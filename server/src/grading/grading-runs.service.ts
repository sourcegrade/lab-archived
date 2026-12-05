import { Injectable } from '@nestjs/common';
import { NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { DomainEntity } from '../common/in-memory.repository';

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
  // Grading runs are still kept in memory of the process (see PR: not yet persisted).
  private readonly items = new Map<string, GradingRun>();
  private readonly repo = {
    update: (id: string, patch: Partial<GradingRun>) => Object.assign(this.get(id), patch),
  };

  createQueued(submissionId: string): GradingRun {
    const run: GradingRun = { id: randomUUID(), createdUtc: new Date(), submissionId, status: 'queued', attempts: 0 };
    this.items.set(run.id, run);
    return run;
  }

  get(id: string): GradingRun {
    const run = this.items.get(id);
    if (!run) throw new NotFoundException(`GradingRun ${id} not found`);
    return run;
  }

  findBySubmission(submissionId: string): GradingRun[] {
    return [...this.items.values()]
      .filter((r) => r.submissionId === submissionId).sort((a, b) => +a.createdUtc - +b.createdUtc);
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
