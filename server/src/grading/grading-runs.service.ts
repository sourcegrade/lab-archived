import { Injectable } from '@nestjs/common';
import { DomainEntity, InMemoryRepository } from '../common/in-memory.repository';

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
  attempts: number;
  runtimeMs?: number;
  error?: string;
}

@Injectable()
export class GradingRunsService {
  private readonly repo = new InMemoryRepository<GradingRun>();

  createQueued(submissionId: string): GradingRun {
    return this.repo.create({ submissionId, status: 'queued', attempts: 0 });
  }

  get(id: string): GradingRun {
    return this.repo.getById(id, 'GradingRun');
  }

  findBySubmission(submissionId: string): GradingRun[] {
    return this.repo.findAll((r) => r.submissionId === submissionId).sort((a, b) => +a.createdUtc - +b.createdUtc);
  }

  lastForSubmission(submissionId: string): GradingRun | undefined {
    return this.findBySubmission(submissionId).at(-1);
  }

  markRunning(id: string): GradingRun {
    const run = this.get(id);
    return this.repo.update(id, { status: 'running', attempts: run.attempts + 1, error: undefined });
  }

  complete(id: string, result: GradingResult, runtimeMs: number): GradingRun {
    return this.repo.update(id, { ...result, status: 'graded', runtimeMs });
  }

  /** Back to queued while BullMQ still retries, failed once attempts are exhausted. */
  fail(id: string, error: string, final: boolean): GradingRun {
    return this.repo.update(id, { status: final ? 'failed' : 'queued', error });
  }
}
