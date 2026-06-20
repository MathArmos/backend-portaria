import { EventEmitter } from 'events';

EventEmitter.defaultMaxListeners = 30;

// GR-7.5: route ioredis through ioredis-mock for the whole suite. The redis
// connection singleton (src/lib/redis.ts) and the BullMQ Queue singletons build
// a real IORedis client at import, which opened a socket to 127.0.0.1:6379
// (ECONNREFUSED) and left an open handle that forced Jest to exit. The in-memory
// mock has no socket, so no connection error and no lingering handle.
jest.mock('ioredis', () => require('ioredis-mock'));
