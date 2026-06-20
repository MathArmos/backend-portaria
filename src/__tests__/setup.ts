import { EventEmitter } from 'events';

EventEmitter.defaultMaxListeners = 30;

// GR-7.5: route ioredis through ioredis-mock for the whole suite. The redis
// connection singleton (src/lib/redis.ts) and the BullMQ Queue singletons build
// a real IORedis client at import, which opened a socket to 127.0.0.1:6379
// (ECONNREFUSED) and left an open handle that forced Jest to exit. The in-memory
// mock has no socket, so no connection error and no lingering handle.
jest.mock('ioredis', () => require('ioredis-mock'));

// GR-7.6: stub BullMQ at the boundary for the whole suite. Even over ioredis-mock,
// a real Queue/Worker runs connection bootstrap (RedisConnection.waitUntilReady →
// redis.info()) asynchronously. ioredis-mock's info command mis-parses for BullMQ
// (`doc.split is not a function`) and, worse, the promise resolves *after* the
// owning suite's Jest environment is torn down — ioredis-mock then lazily
// `require()`s a file post-teardown, throwing an uncaught ReferenceError that
// fails the run with exit code 1 even though every test passed. We never run a
// real broker in tests (controllers/services receive queue stubs via DI), so
// replace Queue/Worker with inert EventEmitter-based fakes that do zero I/O.
// Per-file `jest.mock('bullmq', …)` in the queue/worker unit tests overrides this.
// Queue and Worker are jest.fn() constructors (not plain classes) so the
// queue/worker unit tests can still introspect them as `jest.MockedClass`
// (`.mock.calls`, `.mock.instances`, `instance.on.mock.calls`). Each instance
// carries jest.fn() methods and does no real I/O. A file-level
// `jest.mock('bullmq', factory)` (e.g. WhatsAppQueue.test) still overrides this.
jest.mock('bullmq', () => {
  const applyFakeInstance = (self: Record<string, unknown>) => {
    self.add = jest.fn().mockResolvedValue({ id: 'test-job' });
    self.on = jest.fn();
    self.close = jest.fn().mockResolvedValue(undefined);
    self.run = jest.fn();
    self.obliterate = jest.fn().mockResolvedValue(undefined);
  };

  const Queue = jest.fn().mockImplementation(function (this: Record<string, unknown>) {
    applyFakeInstance(this);
  });

  const Worker = jest.fn().mockImplementation(function (this: Record<string, unknown>) {
    applyFakeInstance(this);
  });

  class Job {}

  return { __esModule: true, Queue, Worker, Job };
});
