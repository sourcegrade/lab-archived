import { Job } from 'bullmq';
import { Grader } from './grader';
import { GradingJobData } from './grading.constants';
import { GradingRunsService } from './grading-runs.service';
import { GradingProcessor } from './grading.processor';
import { RunnerPoolService } from './runner-pool.service';
import { RepositoryFactory } from '../common/persistence.module';

const result = { minPoints: 0, maxPoints: 10, achievedMinPoints: 7, achievedMaxPoints: 8, gradedRubric: {} };

async function setup(grader: Grader) {
  const runs = new GradingRunsService(RepositoryFactory.inMemory());
  const pool = new RunnerPoolService(2);
  const processor = new GradingProcessor(runs, pool, grader);
  const run = await runs.createQueued('sub-1');
  const job = (attemptsMade: number) =>
    ({
      data: { gradingRunId: run.id, submissionId: 'sub-1', assignmentId: 'a-1', requirements: ['A'] },
      attemptsMade,
      opts: { attempts: 3 },
    }) as unknown as Job<GradingJobData>;
  return { runs, pool, processor, run, job };
}

describe('GradingProcessor', () => {
  it('stores the result and frees the runner', async () => {
    const { runs, pool, processor, run, job } = await setup({ grade: async () => result });
    await processor.process(job(0));
    expect(await runs.get(run.id)).toMatchObject({ status: 'graded', achievedMaxPoints: 8, attempts: 1 });
    expect(pool.snapshot().every((r) => !r.busy)).toBe(true);
  });

  it('requeues on a retryable failure and fails on the last attempt', async () => {
    const { runs, pool, processor, run, job } = await setup({
      grade: async () => {
        throw new Error('boom');
      },
    });
    await expect(processor.process(job(0))).rejects.toThrow('boom');
    expect(await runs.get(run.id)).toMatchObject({ status: 'queued', error: 'boom' });
    await expect(processor.process(job(2))).rejects.toThrow('boom');
    expect(await runs.get(run.id)).toMatchObject({ status: 'failed', attempts: 2 });
    expect(pool.snapshot().every((r) => !r.busy)).toBe(true);
  });
});
