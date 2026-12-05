import { IsBase64, IsNotEmpty, IsUUID } from 'class-validator';
import { BadRequestException, ForbiddenException, Injectable } from '@nestjs/common';
import { AssignmentsService } from '../assignments/assignments.service';
import { DomainEntity, InMemoryRepository } from '../common/in-memory.repository';
import { GradingRun, GradingRunsService } from '../grading/grading-runs.service';
import { GradingService } from '../grading/grading.service';
import { UsersService } from '../users/users.service';

export interface Submission extends DomainEntity {
  assignmentId: string;
  submitterId: string;
  uploaded: Date;
  size: number;
}

export class CreateSubmissionDto {
  @IsUUID()
  assignmentId!: string;

  @IsUUID()
  submitterId!: string;

  /** Submission archive, base64 encoded. */
  @IsBase64()
  @IsNotEmpty()
  contentBase64!: string;
}

export type SubmissionStatus = 'ALL' | 'PENDING_GRADE' | 'GRADED';

@Injectable()
export class SubmissionsService {
  private readonly repo = new InMemoryRepository<Submission>();
  private readonly contents = new Map<string, Buffer>();

  constructor(
    private readonly assignments: AssignmentsService,
    private readonly users: UsersService,
    private readonly grading: GradingService,
    private readonly runs: GradingRunsService,
  ) {}

  /** Stores the submission and queues a grading run for it. */
  async create(dto: CreateSubmissionDto, now = new Date()): Promise<{ submission: Submission; gradingRun: GradingRun }> {
    const assignment = this.assignments.get(dto.assignmentId);
    this.users.get(dto.submitterId);
    if (now > assignment.submissionDeadlineUtc) throw new ForbiddenException('Submission deadline has passed');
    const bytes = Buffer.from(dto.contentBase64 ?? '', 'base64');
    if (bytes.length === 0) throw new BadRequestException('Empty submission');
    const submission = this.repo.create({
      assignmentId: assignment.id,
      submitterId: dto.submitterId,
      uploaded: now,
      size: bytes.length,
    });
    this.contents.set(submission.id, bytes);
    const gradingRun = await this.grading.enqueue({
      submissionId: submission.id,
      assignmentId: assignment.id,
      requirements: assignment.requirements,
    });
    return { submission, gradingRun };
  }

  get(id: string): Submission {
    return this.repo.getById(id, 'Submission');
  }

  content(id: string): Buffer | undefined {
    return this.contents.get(id);
  }

  findByAssignment(assignmentId: string, status: SubmissionStatus = 'ALL'): Submission[] {
    return this.repo
      .findAll((s) => s.assignmentId === assignmentId)
      .filter((s) => {
        if (status === 'ALL') return true;
        const graded = this.runs.lastForSubmission(s.id)?.status === 'graded';
        return status === 'GRADED' ? graded : !graded;
      });
  }

  findByUserAndAssignment(userId: string, assignmentId: string): Submission[] {
    return this.repo.findAll((s) => s.submitterId === userId && s.assignmentId === assignmentId);
  }

  async regrade(id: string): Promise<GradingRun> {
    const submission = this.get(id);
    const assignment = this.assignments.get(submission.assignmentId);
    return this.grading.enqueue({ submissionId: id, assignmentId: assignment.id, requirements: assignment.requirements });
  }
}
