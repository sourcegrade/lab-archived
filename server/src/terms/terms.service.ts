import { IsISO8601, IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { BadRequestException, Injectable } from '@nestjs/common';
import { DomainEntity, Repository } from '../common/in-memory.repository';
import { RepositoryFactory } from '../common/persistence.module';

export interface Term extends DomainEntity {
  name: string;
  start: Date;
  end?: Date;
}

export class CreateTermDto {
  @IsString()
  @IsNotEmpty()
  name!: string;

  @IsISO8601()
  start!: string;

  @IsOptional()
  @IsISO8601()
  end?: string;
}

@Injectable()
export class TermsService {
  private readonly repo: Repository<Term>;

  constructor(repositories: RepositoryFactory) {
    this.repo = repositories.create<Term>('term');
  }

  create(dto: CreateTermDto): Promise<Term> {
    const start = new Date(dto.start);
    const end = dto.end ? new Date(dto.end) : undefined;
    if (isNaN(start.getTime()) || (end && isNaN(end.getTime()))) throw new BadRequestException('Invalid date');
    if (end && end < start) throw new BadRequestException('Term ends before it starts');
    return this.repo.create({ name: dto.name, start, end });
  }

  get(id: string): Promise<Term> {
    return this.repo.getById(id, 'Term');
  }

  /** Port of Term.Matcher: "All", "Current", a name or an id. */
  async match(matcher: string, now = new Date()): Promise<Term[]> {
    if (matcher === 'All') return this.repo.findAll();
    if (matcher === 'Current') return (await this.repo.findAll()).filter((t) => t.start <= now && (!t.end || now < t.end));
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(matcher);
    const byId = isUuid ? await this.repo.findById(matcher) : undefined;
    if (byId) return [byId];
    return this.repo.findAll({ name: matcher });
  }
}
