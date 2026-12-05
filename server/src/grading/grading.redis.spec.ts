import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { validationPipe } from '../common/validation';
import { AppModule } from '../app.module';
import { GradingWorkerModule } from './grading-worker.module';
import { AssignmentsService } from '../assignments/assignments.service';
import { CoursesService } from '../courses/courses.service';
import { TermsService } from '../terms/terms.service';
import { UsersService } from '../users/users.service';

/** Full stack against a real Redis; runs only when REDIS_HOST is set. With DATABASE_URL it also uses Postgres via Prisma. */
const describeRedis = process.env.REDIS_HOST ? describe : describe.skip;

describeRedis('grading through BullMQ + Redis', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule, GradingWorkerModule] }).compile();
    app = moduleRef.createNestApplication();
    app.useGlobalPipes(validationPipe());
    await app.init();
  });

  afterAll(() => app.close());

  it('grades a submission asynchronously', async () => {
    const user = await app.get(UsersService).create({ email: 'r@example.org', username: `redis-${Date.now()}` });
    const term = await app.get(TermsService).create({ name: 'WS', start: '2024-10-01T00:00:00Z' });
    const course = await app.get(CoursesService).create({ ownerId: user.id, termId: term.id, name: `C-${Date.now()}` });
    const assignment = await app.get(AssignmentsService).create({
      courseId: course.id,
      name: 'H01',
      submissionDeadlineUtc: '2999-01-01T00:00:00Z',
    });
    const res = await request(app.getHttpServer())
      .post('/submissions')
      .send({ assignmentId: assignment.id, submitterId: user.id, contentBase64: 'eg==' })
      .expect(201);

    const runId = res.body.gradingRun.id;
    let status = 'queued';
    for (let i = 0; i < 50 && status !== 'graded'; i++) {
      await new Promise((r) => setTimeout(r, 100));
      status = (await request(app.getHttpServer()).get(`/grading/runs/${runId}`)).body.status;
    }
    expect(status).toBe('graded');
  });
});
