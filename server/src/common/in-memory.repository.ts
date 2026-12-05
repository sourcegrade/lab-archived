import { NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';

export interface DomainEntity {
  id: string;
  createdUtc: Date;
}

export type CreateData<T extends DomainEntity> = Omit<T, 'id' | 'createdUtc'>;

/**
 * Async repository mirroring the Kotlin `Repository`/`MutableRepository` contracts.
 * Implemented in memory (tests, no DATABASE_URL) and with Prisma/Postgres.
 */
export interface Repository<T extends DomainEntity> {
  create(data: CreateData<T>): Promise<T>;
  findById(id: string): Promise<T | undefined>;
  getById(id: string, what?: string): Promise<T>;
  /** Equality filter on top-level fields. */
  findAll(where?: Partial<T>): Promise<T[]>;
  update(id: string, patch: Partial<T>): Promise<T>;
  delete(id: string): Promise<boolean>;
}

export class InMemoryRepository<T extends DomainEntity> implements Repository<T> {
  protected readonly items = new Map<string, T>();

  async create(data: CreateData<T>): Promise<T> {
    const entity = { ...data, id: randomUUID(), createdUtc: new Date() } as T;
    this.items.set(entity.id, entity);
    return entity;
  }

  async findById(id: string): Promise<T | undefined> {
    return this.items.get(id);
  }

  async getById(id: string, what = 'Entity'): Promise<T> {
    const entity = this.items.get(id);
    if (!entity) throw new NotFoundException(`${what} ${id} not found`);
    return entity;
  }

  async findAll(where: Partial<T> = {}): Promise<T[]> {
    const entries = Object.entries(where) as [keyof T, unknown][];
    return [...this.items.values()].filter((item) => entries.every(([k, v]) => item[k] === v));
  }

  async update(id: string, patch: Partial<T>): Promise<T> {
    const entity = await this.getById(id);
    Object.assign(entity, patch);
    return entity;
  }

  async delete(id: string): Promise<boolean> {
    return this.items.delete(id);
  }
}
