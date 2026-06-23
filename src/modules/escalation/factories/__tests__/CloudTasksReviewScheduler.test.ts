import { CloudTasksReviewScheduler } from '../CloudTasksReviewScheduler';
import type { ReviewJobData } from '../../../../lib/queues/ReviewQueue';

// GCR-09 — Cloud Tasks adapter must schedule a task with the same delay semantics
// and payload as the BullMQ scheduler, targeting the worker /push/review route with
// an OIDC token. EscalationService is untouched (it only uses IReviewScheduler).
describe('CloudTasksReviewScheduler (GCR-09)', () => {
  const cfg = {
    projectId: 'guardian-demo',
    location: 'southamerica-east1',
    queue: 'review-requests',
    workerPushBaseUrl: 'https://guardian-worker.example.run.app',
    serviceAccountEmail: 'push@guardian-demo.iam.gserviceaccount.com',
    audience: 'https://guardian-worker.example.run.app',
  };

  const job: ReviewJobData = {
    phone: '5511999999999',
    tenantId: 'tenant-1',
    sessionId: 'session-1',
    escalationId: 'esc-1',
  };

  const buildClient = () => {
    const queuePath = jest
      .fn()
      .mockReturnValue(
        'projects/guardian-demo/locations/southamerica-east1/queues/review-requests',
      );
    const createTask = jest.fn().mockResolvedValue([{ name: 'task-1' }]);

    return { client: { queuePath, createTask } as never, queuePath, createTask };
  };

  it('creates a Cloud Task targeting /push/review with OIDC and the job payload', async () => {
    const { client, queuePath, createTask } = buildClient();
    const scheduler = new CloudTasksReviewScheduler(client, cfg);

    const before = Math.floor(Date.now() / 1000);
    await scheduler.schedule(job, 3_600_000); // 1h delay
    const after = Math.floor(Date.now() / 1000) + 3600;

    expect(queuePath).toHaveBeenCalledWith(cfg.projectId, cfg.location, cfg.queue);
    expect(createTask).toHaveBeenCalledTimes(1);

    const request = createTask.mock.calls[0][0] as {
      parent: string;
      task: {
        scheduleTime: { seconds: number };
        httpRequest: {
          httpMethod: string;
          url: string;
          body: Buffer;
          oidcToken: { serviceAccountEmail: string; audience: string };
        };
      };
    };

    expect(request.parent).toContain('review-requests');
    expect(request.task.httpRequest.httpMethod).toBe('POST');
    expect(request.task.httpRequest.url).toBe(`${cfg.workerPushBaseUrl}/push/review`);
    expect(request.task.httpRequest.oidcToken).toEqual({
      serviceAccountEmail: cfg.serviceAccountEmail,
      audience: cfg.audience,
    });

    // delay semantics: scheduled ~1h from now
    expect(request.task.scheduleTime.seconds).toBeGreaterThanOrEqual(before + 3600);
    expect(request.task.scheduleTime.seconds).toBeLessThanOrEqual(after + 1);

    // payload equivalence
    expect(JSON.parse(request.task.httpRequest.body.toString())).toEqual(job);
  });
});
