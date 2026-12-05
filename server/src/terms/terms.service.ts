import { IsISO8601, IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { BadRequestException, Injectable } from '@nestjs/common';
import { DomainEntity, InMemoryRepository } from '../common/in-memory.repository';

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
  private readonly repo = new InMemoryRepository<Term>();

  create(dto: CreateTermDto): Term {
    const start = new Date(dto.start);
    const end = dto.end ? new Date(dto.end) : undefined;
    if (isNaN(start.getTime()) || (end && isNaN(end.getTime()))) throw new BadRequestException('Invalid date');
    if (end && end < start) throw new BadRequestException('Term ends before it starts');
    return this.repo.create({ name: dto.name, start, end });
  }

  get(id: string): Term {
    return this.repo.getById(id, 'Term');
  }

  /** Port of Term.Matcher: "All", "Current", a name or an id. */
  match(matcher: string, now = new Date()): Term[] {
    if (matcher === 'All') return this.repo.findAll();
    if (matcher === 'Current') return this.repo.findAll((t) => t.start <= now && (!t.end || now < t.end));
    const byId = this.repo.findById(matcher);
    if (byId) return [byId];
    return this.repo.findAll((t) => t.name === matcher);
  }
}
