import { NotFoundException } from '@nestjs/common';
import { CreateData, DomainEntity, Repository } from './in-memory.repository';

/** The subset of a Prisma model delegate (prisma.user, prisma.course, ...) the repository needs. */
export interface PrismaDelegate {
  create(args: { data: any }): Promise<any>;
  findUnique(args: { where: { id: string } }): Promise<any>;
  findMany(args: { where?: any; orderBy?: any }): Promise<any[]>;
  update(args: { where: { id: string }; data: any }): Promise<any>;
  deleteMany(args: { where: { id: string } }): Promise<{ count: number }>;
}

const clean = <T>(row: any): T => {
  if (!row) return row;
  const out: any = {};
  for (const [k, v] of Object.entries(row)) out[k] = v === null ? undefined : v;
  return out as T;
};

export class PrismaRepository<T extends DomainEntity> implements Repository<T> {
  constructor(private readonly delegate: PrismaDelegate) {}

  async create(data: CreateData<T>): Promise<T> {
    return clean<T>(await this.delegate.create({ data }));
  }

  async findById(id: string): Promise<T | undefined> {
    return clean<T>(await this.delegate.findUnique({ where: { id } })) ?? undefined;
  }

  async getById(id: string, what = 'Entity'): Promise<T> {
    const entity = await this.findById(id).catch(() => undefined);
    if (!entity) throw new NotFoundException(`${what} ${id} not found`);
    return entity;
  }

  async findAll(where: Partial<T> = {}): Promise<T[]> {
    return (await this.delegate.findMany({ where, orderBy: { createdUtc: 'asc' } })).map((r) => clean<T>(r));
  }

  async update(id: string, patch: Partial<T>): Promise<T> {
    return clean<T>(await this.delegate.update({ where: { id }, data: patch }));
  }

  async delete(id: string): Promise<boolean> {
    return (await this.delegate.deleteMany({ where: { id } })).count > 0;
  }
}
