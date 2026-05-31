jest.mock('bullmq');

jest.mock('../../redis', () => ({}));

jest.mock('../../../modules/message/factories/MessageFactory', () => ({
  messageRepository: { deleteExpired: jest.fn().mockResolvedValue(5) },
}));

jest.mock('../../logger', () => ({
  __esModule: true,
  default: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

jest.mock('../MessageRetentionHeartbeat', () => ({
  recordPurgeSuccess: jest.fn().mockResolvedValue(undefined),
  checkRetentionHeartbeatOnBoot: jest.fn().mockResolvedValue(undefined),
}));

import '../MessageRetentionWorker';
import { Worker } from 'bullmq';

const MockWorker = Worker as jest.MockedClass<typeof Worker>;

describe('MessageRetentionWorker', () => {

  it('[C05-a] Worker instanciado com nome de fila "message-retention" e concurrency 1', () => {

    expect(MockWorker).toHaveBeenCalledTimes(1);
    expect(MockWorker.mock.calls[0][0]).toBe('message-retention');
    expect(MockWorker.mock.calls[0][2]).toMatchObject({ concurrency: 1 });
  });

  it('[C05-b] processador do worker chama messageRepository.deleteExpired() uma vez', async () => {

    const { messageRepository } = require('../../../modules/message/factories/MessageFactory');
    const processorFn = MockWorker.mock.calls[0][1] as Function;

    await processorFn({});

    expect(messageRepository.deleteExpired).toHaveBeenCalledTimes(1);
  });

  it('[C05-c] processador registra count de mensagens deletadas via logger.info', async () => {

    const logger = require('../../logger').default;

    expect(logger.info).toHaveBeenCalledWith(
      expect.objectContaining({ deletedCount: 5 }),
      expect.any(String),
    );
  });

  it('[T8] processador grava o heartbeat via recordPurgeSuccess(deletedCount)', async () => {

    const { recordPurgeSuccess } = require('../MessageRetentionHeartbeat');
    const processorFn = MockWorker.mock.calls[0][1] as Function;

    await processorFn({});

    expect(recordPurgeSuccess).toHaveBeenCalledWith(5);
  });
});
