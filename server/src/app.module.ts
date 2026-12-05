import { Module } from '@nestjs/common';
import { AssignmentsModule } from './assignments/assignments.module';
import { bullRoot } from './common/bull-root';
import { PersistenceModule } from './common/persistence.module';
import { CoursesModule } from './courses/courses.module';
import { GradingModule } from './grading/grading.module';
import { SubmissionsModule } from './submissions/submissions.module';
import { TermsModule } from './terms/terms.module';
import { UsersModule } from './users/users.module';

/** API process: REST + enqueue only. The grading worker runs separately (worker.ts). */
@Module({
  imports: [
    bullRoot(),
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
