import { Injectable } from '@nestjs/common';
import { DomainEntity, Repository } from '../common/in-memory.repository';
import { RepositoryFactory } from '../common/persistence.module';

export type GradingRunStatus = 'queued' | 'running' | 'graded' | 'failed';

export interface GradingResult {
  minPoints: number;
  maxPoints: number;
  achievedMinPoints: number;
  achievedMaxPoints: number;
  /** Graded rubric as produced by the grader (see common/protobuf/rubric.proto). */
  gradedRubric: unknown;
}

export interface GradingRun extends DomainEntity, Partial<GradingResult> {
  submissionId: string;
  status: GradingRunStatus;
  /** Deterministic BullMQ job id: grade-<submissionId>-<sequence>. */
  jobId?: string;
  attempts: number;
  runtimeMs?: number;
  error?: string;
}

@Injectable()
export class GradingRunsService {
  private readonly repo: Repository<GradingRun>;

  constructor(repositories: RepositoryFactory) {
    this.repo = repositories.create<GradingRun>('gradingRun');
  }

  async createQueued(submissionId: string): Promise<GradingRun> {
    const sequence = (await this.findBySubmission(submissionId)).length + 1;
    return this.repo.create({ submissionId, status: 'queued', attempts: 0, jobId: `grade-${submissionId}-${sequence}` });
  }

  findQueued(): Promise<GradingRun[]> {
    return this.repo.findAll({ status: 'queued' });
  }

  get(id: string): Promise<GradingRun> {
    return this.repo.getById(id, 'GradingRun');
  }

  async findBySubmission(submissionId: string): Promise<GradingRun[]> {
    return (await this.repo.findAll({ submissionId })).sort((a, b) => +a.createdUtc - +b.createdUtc);
  }

  async lastForSubmission(submissionId: string): Promise<GradingRun | undefined> {
    return (await this.findBySubmission(submissionId)).at(-1);
  }

  /** `attempt` comes from BullMQ (attemptsMade + 1), so stalled re-runs do not skew the count. */
  markRunning(id: string, attempt: number): Promise<GradingRun> {
    return this.repo.update(id, { status: 'running', attempts: attempt, error: null as unknown as undefined });
  }

  complete(id: string, result: GradingResult, runtimeMs: number): Promise<GradingRun> {
    return this.repo.update(id, { ...result, status: 'graded', runtimeMs });
  }

  /** Back to queued while BullMQ still retries, failed once attempts are exhausted. */
  fail(id: string, error: string, final: boolean): Promise<GradingRun> {
    return this.repo.update(id, { status: final ? 'failed' : 'queued', error });
  }
}
