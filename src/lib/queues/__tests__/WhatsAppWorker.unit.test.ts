jest.mock('bullmq');

jest.mock('../../redis', () => ({}));

jest.mock('../../../modules/agent/factories/AgentFactory', () => ({
  conversationService: {
    processMessage: jest.fn().mockResolvedValue(undefined),
    escalateFailedJob: jest.fn().mockResolvedValue(undefined),
  },
}));

jest.mock('../../logger', () => ({
  __esModule: true,
  default: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

import '../WhatsAppWorker';
import { Worker } from 'bullmq';

const MockWorker = Worker as jest.MockedClass<typeof Worker>;

const mockJobData = {
  from: '5511999',
  wamid: 'wamid-abc',
  text: 'Olá',
  type: 'text',
  timestamp: Date.now(),
  phoneNumberId: 'phone-123',
};

describe('WhatsAppWorker', () => {

  it('[WW-a] Worker instanciado com nome de fila "whatsapp-messages"', () => {

    expect(MockWorker).toHaveBeenCalledTimes(1);
    expect(MockWorker.mock.calls[0][0]).toBe('whatsapp-messages');
  });

  it('[WW-b] processador chama conversationService.processMessage com job.data correto', async () => {

    const { conversationService } = require('../../../modules/agent/factories/AgentFactory');
    const processorFn = MockWorker.mock.calls[0][1] as Function;

    await processorFn({ data: mockJobData });

    expect(conversationService.processMessage).toHaveBeenCalledTimes(1);
    expect(conversationService.processMessage).toHaveBeenCalledWith(mockJobData);
  });

  it('[WW-c] processador não lança exceção com job.data undefined', async () => {

    const processorFn = MockWorker.mock.calls[0][1] as Function;

    await expect(processorFn({ data: undefined })).resolves.not.toThrow();
  });

  it('[WW-d] handler failed aciona escalateFailedJob quando job.data está presente', async () => {

    const { conversationService } = require('../../../modules/agent/factories/AgentFactory');
    const workerInstance = MockWorker.mock.instances[0];
    const onCalls = (workerInstance.on as jest.Mock).mock.calls;
    const [, failedHandler] = onCalls.find(([event]: [string]) => event === 'failed')!;

    await failedHandler({ id: 'j1', data: mockJobData }, new Error('boom'));

    expect(conversationService.escalateFailedJob).toHaveBeenCalledWith(mockJobData);
  });
});
