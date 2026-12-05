import { Module } from '@nestjs/common';
import { bullRoot } from './common/bull-root';
import { PersistenceModule } from './common/persistence.module';
import { GradingWorkerModule } from './grading/grading-worker.module';

@Module({ imports: [bullRoot(), PersistenceModule, GradingWorkerModule] })
export class WorkerAppModule {}
