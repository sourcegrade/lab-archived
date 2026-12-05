import { IsNotEmpty, IsOptional, IsString, IsUUID } from 'class-validator';
import { ConflictException, Injectable } from '@nestjs/common';
import { DomainEntity, Repository } from '../common/in-memory.repository';
import { RepositoryFactory } from '../common/persistence.module';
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
  private readonly repo: Repository<Course>;

  constructor(
    repositories: RepositoryFactory,
    private readonly users: UsersService,
    private readonly terms: TermsService,
  ) {
    this.repo = repositories.create<Course>('course');
  }

  async create(dto: CreateCourseDto): Promise<Course> {
    await this.users.get(dto.ownerId);
    await this.terms.get(dto.termId);
    if (await this.findByName(dto.name)) throw new ConflictException(`Course ${dto.name} exists`);
    return this.repo.create({ ownerId: dto.ownerId, termId: dto.termId, name: dto.name, description: dto.description ?? '' });
  }

  get(id: string): Promise<Course> {
    return this.repo.getById(id, 'Course');
  }

  async findByName(name: string): Promise<Course | undefined> {
    return (await this.repo.findAll({ name }))[0];
  }

  findAll(termId?: string): Promise<Course[]> {
    return this.repo.findAll(termId ? { termId } : {});
  }
}
