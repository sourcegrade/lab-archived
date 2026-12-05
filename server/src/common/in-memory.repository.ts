import { NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';

export interface DomainEntity {
  id: string;
  createdUtc: Date;
}

/**
 * Minimal repository mirroring the Kotlin `Repository`/`MutableRepository` contracts
 * (findById, findAll, create, delete). In-memory for now; a Prisma/Postgres
 * implementation can replace it behind the same interface.
 */
export class InMemoryRepository<T extends DomainEntity> {
  protected readonly items = new Map<string, T>();

  create(data: Omit<T, 'id' | 'createdUtc'>): T {
    const entity = { ...data, id: randomUUID(), createdUtc: new Date() } as T;
    this.items.set(entity.id, entity);
    return entity;
  }

  findById(id: string): T | undefined {
    return this.items.get(id);
  }

  getById(id: string, what = 'Entity'): T {
    const entity = this.items.get(id);
    if (!entity) throw new NotFoundException(`${what} ${id} not found`);
    return entity;
  }

  findAll(predicate: (item: T) => boolean = () => true): T[] {
    return [...this.items.values()].filter(predicate);
  }

  update(id: string, patch: Partial<T>): T {
    const entity = this.getById(id);
    Object.assign(entity, patch);
    return entity;
  }

  delete(id: string): boolean {
    return this.items.delete(id);
  }
}
