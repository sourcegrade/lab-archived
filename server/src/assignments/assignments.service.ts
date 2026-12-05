import { BadRequestException, Injectable } from '@nestjs/common';
import { DomainEntity, InMemoryRepository } from '../common/in-memory.repository';
import { CoursesService } from '../courses/courses.service';

export interface Assignment extends DomainEntity {
  courseId: string;
  name: string;
  description: string;
  submissionDeadlineUtc: Date;
  /** Grader requirements (e.g. image/toolchain); jobs with equal requirements can share a runner. */
  requirements: string[];
}

export interface CreateAssignmentDto {
  courseId: string;
  name: string;
  description?: string;
  submissionDeadlineUtc: string;
  requirements?: string[];
}

@Injectable()
export class AssignmentsService {
  private readonly repo = new InMemoryRepository<Assignment>();

  constructor(private readonly courses: CoursesService) {}

  create(dto: CreateAssignmentDto): Assignment {
    this.courses.get(dto.courseId);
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

  get(id: string): Assignment {
    return this.repo.getById(id, 'Assignment');
  }

  findAllByCourse(courseId: string): Assignment[] {
    return this.repo.findAll((a) => a.courseId === courseId);
  }

  findAllByName(partial: string): Assignment[] {
    return this.repo.findAll((a) => a.name.includes(partial));
  }
}
