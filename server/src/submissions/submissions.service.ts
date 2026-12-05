import { IsBase64, IsNotEmpty, IsUUID } from 'class-validator';
import { BadRequestException, ConflictException, ForbiddenException, Injectable } from '@nestjs/common';
import { AssignmentsService } from '../assignments/assignments.service';
import { DomainEntity, Repository } from '../common/in-memory.repository';
import { RepositoryFactory } from '../common/persistence.module';
import { GradingRun, GradingRunsService } from '../grading/grading-runs.service';
import { GradingService } from '../grading/grading.service';
import { UsersService } from '../users/users.service';

export interface Submission extends DomainEntity {
  assignmentId: string;
  submitterId: string;
  uploaded: Date;
  size: number;
  content?: Buffer;
}

const withoutContent = ({ content, ...rest }: Submission): Submission => rest;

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
  private readonly repo: Repository<Submission>;

  constructor(
    repositories: RepositoryFactory,
    private readonly assignments: AssignmentsService,
    private readonly users: UsersService,
    private readonly grading: GradingService,
    private readonly runs: GradingRunsService,
  ) {
    this.repo = repositories.create<Submission>('submission');
    this.grading.resolveJobData = async (submissionId) => {
      const submission = await this.repo.findById(submissionId);
      if (!submission) return undefined;
      const assignment = await this.assignments.get(submission.assignmentId);
      return { assignmentId: assignment.id, requirements: assignment.requirements };
    };
  }

  /** Stores the submission and queues a grading run for it. */
  async create(dto: CreateSubmissionDto, now = new Date()): Promise<{ submission: Submission; gradingRun: GradingRun }> {
    const assignment = await this.assignments.get(dto.assignmentId);
    await this.users.get(dto.submitterId);
    if (now > assignment.submissionDeadlineUtc) throw new ForbiddenException('Submission deadline has passed');
    const bytes = Buffer.from(dto.contentBase64 ?? '', 'base64');
    if (bytes.length === 0) throw new BadRequestException('Empty submission');
    const submission = withoutContent(await this.repo.create({
      assignmentId: assignment.id,
      submitterId: dto.submitterId,
      uploaded: now,
      size: bytes.length,
      content: bytes,
    }));
    const gradingRun = await this.grading.enqueue({
      submissionId: submission.id,
      assignmentId: assignment.id,
      requirements: assignment.requirements,
    });
    return { submission, gradingRun };
  }

  async get(id: string): Promise<Submission> {
    return withoutContent(await this.repo.getById(id, 'Submission'));
  }

  async content(id: string): Promise<Buffer | undefined> {
    return (await this.repo.findById(id))?.content;
  }

  async findByAssignment(assignmentId: string, status: SubmissionStatus = 'ALL'): Promise<Submission[]> {
    const submissions = (await this.repo.findAll({ assignmentId })).map(withoutContent);
    if (status === 'ALL') return submissions;
    const graded = await Promise.all(
      submissions.map(async (s) => (await this.runs.lastForSubmission(s.id))?.status === 'graded'),
    );
    return submissions.filter((_, i) => (status === 'GRADED' ? graded[i] : !graded[i]));
  }

  async findByUserAndAssignment(userId: string, assignmentId: string): Promise<Submission[]> {
    return (await this.repo.findAll({ submitterId: userId, assignmentId })).map(withoutContent);
  }

  async regrade(id: string): Promise<GradingRun> {
    const submission = await this.get(id);
    const last = await this.runs.lastForSubmission(id);
    if (last && (last.status === 'queued' || last.status === 'running')) {
      throw new ConflictException(`Grading run ${last.id} is still ${last.status}`);
    }
    const assignment = await this.assignments.get(submission.assignmentId);
    return this.grading.enqueue({ submissionId: id, assignmentId: assignment.id, requirements: assignment.requirements });
  }
}
