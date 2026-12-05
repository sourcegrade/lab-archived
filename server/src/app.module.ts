import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { AssignmentsModule } from './assignments/assignments.module';
import { PersistenceModule } from './common/persistence.module';
import { CoursesModule } from './courses/courses.module';
import { GradingModule } from './grading/grading.module';
import { SubmissionsModule } from './submissions/submissions.module';
import { TermsModule } from './terms/terms.module';
import { UsersModule } from './users/users.module';

@Module({
  imports: [
    BullModule.forRoot({
      connection: {
        host: process.env.REDIS_HOST ?? 'localhost',
        port: Number(process.env.REDIS_PORT ?? 6379),
        password: process.env.REDIS_PASSWORD || undefined,
      },
    }),
    PersistenceModule,
    UsersModule,
    TermsModule,
    CoursesModule,
    AssignmentsModule,
    SubmissionsModule,
    GradingModule,
  ],
})
export class AppModule {}
