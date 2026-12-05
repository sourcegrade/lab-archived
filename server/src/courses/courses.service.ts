import { IsNotEmpty, IsOptional, IsString, IsUUID } from 'class-validator';
import { ConflictException, Injectable } from '@nestjs/common';
import { DomainEntity, InMemoryRepository } from '../common/in-memory.repository';
import { TermsService } from '../terms/terms.service';
import { UsersService } from '../users/users.service';

export interface Course extends DomainEntity {
  ownerId: string;
  termId: string;
  name: string;
  description: string;
}

export class CreateCourseDto {
  @IsUUID()
  ownerId!: string;

  @IsUUID()
  termId!: string;

  @IsString()
  @IsNotEmpty()
  name!: string;

  @IsOptional()
  @IsString()
  description?: string;
}

@Injectable()
export class CoursesService {
  private readonly repo = new InMemoryRepository<Course>();

  constructor(
    private readonly users: UsersService,
    private readonly terms: TermsService,
  ) {}

  create(dto: CreateCourseDto): Course {
    this.users.get(dto.ownerId);
    this.terms.get(dto.termId);
    if (this.findByName(dto.name)) throw new ConflictException(`Course ${dto.name} exists`);
    return this.repo.create({ ownerId: dto.ownerId, termId: dto.termId, name: dto.name, description: dto.description ?? '' });
  }

  get(id: string): Course {
    return this.repo.getById(id, 'Course');
  }

  findByName(name: string): Course | undefined {
    return this.repo.findAll((c) => c.name === name)[0];
  }

  findAll(termId?: string): Course[] {
    return this.repo.findAll((c) => !termId || c.termId === termId);
  }
}
