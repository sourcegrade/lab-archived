import { Global, Injectable, Module, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { DomainEntity, InMemoryRepository, Repository } from './in-memory.repository';
import { PrismaDelegate, PrismaRepository } from './prisma.repository';

export type ModelName = 'user' | 'term' | 'course' | 'assignment' | 'submission' | 'gradingRun';

/**
 * Hands out repositories: Prisma/Postgres when DATABASE_URL is set, in-memory otherwise
 * (unit and HTTP tests, quick local runs).
 */
@Injectable()
export class RepositoryFactory implements OnModuleInit, OnModuleDestroy {
  private prisma? = process.env.DATABASE_URL ? new PrismaClient() : undefined;

  /** Always in-memory, regardless of DATABASE_URL (unit tests). */
  static inMemory(): RepositoryFactory {
    const factory = new RepositoryFactory();
    factory.prisma = undefined;
    return factory;
  }

  get usesDatabase(): boolean {
    return !!this.prisma;
  }

  create<T extends DomainEntity>(model: ModelName): Repository<T> {
    if (!this.prisma) return new InMemoryRepository<T>();
    return new PrismaRepository<T>(this.prisma[model] as unknown as PrismaDelegate);
  }

  async onModuleInit() {
    await this.prisma?.$connect();
  }

  async onModuleDestroy() {
    await this.prisma?.$disconnect();
  }
}

@Global()
@Module({ providers: [RepositoryFactory], exports: [RepositoryFactory] })
export class PersistenceModule {}
