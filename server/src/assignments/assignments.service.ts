import { IsArray, IsISO8601, IsNotEmpty, IsOptional, IsString, IsUUID } from 'class-validator';
import { BadRequestException, Injectable } from '@nestjs/common';
import { DomainEntity, Repository } from '../common/in-memory.repository';
import { RepositoryFactory } from '../common/persistence.module';
import { CoursesService } from '../courses/courses.service';

export interface Assignment extends DomainEntity {
  courseId: string;
  name: string;
  description: string;
  submissionDeadlineUtc: Date;
  /** Grader requirements (e.g. image/toolchain); jobs with equal requirements can share a runner. */
  requirements: string[];
}

export class CreateAssignmentDto {
  @IsUUID()
  courseId!: string;

  @IsString()
  @IsNotEmpty()
  name!: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsISO8601()
  submissionDeadlineUtc!: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  requirements?: string[];
}

@Injectable()
export class AssignmentsService {
  private readonly repo: Repository<Assignment>;

  constructor(
    repositories: RepositoryFactory,
    private readonly courses: CoursesService,
  ) {
    this.repo = repositories.create<Assignment>('assignment');
  }

  async create(dto: CreateAssignmentDto): Promise<Assignment> {
    await this.courses.get(dto.courseId);
    const deadline = new Date(dto.submissionDeadlineUtc);
    if (isNaN(deadline.getTime())) throw new BadRequestException('Invalid submissionDeadlineUtc');
    return this.repo.create({
      courseId: dto.courseId,
      name: dto.name,
      description: dto.description ?? '',
      submissionDeadlineUtc: deadline,
      requirements: [...(dto.requirements ?? [])].sort(),
    });
  }

  get(id: string): Promise<Assignment> {
    return this.repo.getById(id, 'Assignment');
  }

  findAllByCourse(courseId: string): Promise<Assignment[]> {
    return this.repo.findAll({ courseId });
  }

  async findAllByName(partial: string): Promise<Assignment[]> {
    return (await this.repo.findAll()).filter((a) => a.name.includes(partial));
  }
}
