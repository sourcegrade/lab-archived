import { RepositoryFactory } from '../common/persistence.module';
import { GradingRunsService } from './grading-runs.service';
import { GradingService } from './grading.service';

function setup() {
  const jobs = new Map<string, unknown>();
  const locks = new Set<string>();
  let failAdds = 0;
  const queue = {
    add: jest.fn(async (_name: string, data: unknown, opts: { jobId: string }) => {
      if (failAdds-- > 0) throw new Error('Redis down');
      jobs.set(opts.jobId, data);
      return { id: opts.jobId };
    }),
    getJob: jest.fn(async (id: string) => jobs.get(id)),
    client: Promise.resolve({
      set: jest.fn(async (key: string, _v: string, _px: string, _ms: number, _nx: string) => {
        if (locks.has(key)) return null;
        locks.add(key);
        return 'OK';
      }),
    }),
  };
  const runs = new GradingRunsService(RepositoryFactory.inMemory());
  const grading = new GradingService(queue as any, runs);
  grading.resolveJobData = async () => ({ assignmentId: 'a-1', requirements: ['b', 'a'] });
  return { queue, runs, grading, jobs, failNextAdds: (n: number) => (failAdds = n) };
}

const later = () => new Date(Date.now() + 60_000);

describe('GradingService', () => {
  it('uses a deterministic job id per submission run and deduplicates per submission', async () => {
    const { queue, grading } = setup();
    const first = await grading.enqueue({ submissionId: 's1', assignmentId: 'a-1', requirements: ['x'] });
    const second = await grading.enqueue({ submissionId: 's1', assignmentId: 'a-1', requirements: ['x'] });
    expect(first.jobId).toBe('grade-s1-1');
    expect(second.jobId).toBe('grade-s1-2');
    expect(queue.add.mock.calls[0][2]).toMatchObject({ jobId: 'grade-s1-1', deduplication: { id: 'submission-s1' } });
  });

  it('keeps the run queued when Redis is down and reconcile adds the job later', async () => {
    const { queue, grading, runs, jobs, failNextAdds } = setup();
    failNextAdds(1);
    const run = await grading.enqueue({ submissionId: 's2', assignmentId: 'a-1', requirements: ['a', 'b'] });
    expect((await runs.get(run.id)).status).toBe('queued');
    expect(jobs.size).toBe(0);

    expect(await grading.reconcile(new Date())).toBe(0); // too young, enqueue may still be in flight
    expect(await grading.reconcile(later())).toBe(1);
    expect(jobs.get('grade-s2-1')).toMatchObject({ gradingRunId: run.id, requirements: ['a', 'b'] });

    // Job exists now: nothing to do.
    expect(await grading.reconcile(later())).toBe(0);
    expect(queue.add).toHaveBeenCalledTimes(2);
  });

  it('reconciles only in the process holding the leader lock', async () => {
    const { grading } = setup();
    expect(await grading.reconcileIfLeader()).toBe(0); // got the lock, nothing to do
    expect(await grading.reconcileIfLeader()).toBeUndefined(); // lock held: skipped
  });

  it('ignores runs that are no longer queued', async () => {
    const { grading, runs, failNextAdds } = setup();
    failNextAdds(1);
    const run = await grading.enqueue({ submissionId: 's3', assignmentId: 'a-1', requirements: [] });
    await runs.markRunning(run.id, 1);
    expect(await grading.reconcile(later())).toBe(0);
  });
});
