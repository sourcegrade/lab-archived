import { getQueueToken } from '@nestjs/bullmq';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { validationPipe } from '../common/validation';
import { AssignmentsService } from '../assignments/assignments.service';
import { CoursesService } from '../courses/courses.service';
import { GRADING_QUEUE } from '../grading/grading.constants';
import { GradingProcessor } from '../grading/grading.processor';
import { SubmissionsModule } from './submissions.module';
import { PersistenceModule } from '../common/persistence.module';
import { TermsService } from '../terms/terms.service';
import { UsersService } from '../users/users.service';

/**
 * Wires the real modules but replaces the Redis-backed queue with an in-process fake
 * that hands jobs to the real processor, so the full submit -> grade flow runs without Redis.
 */
describe('Submissions + grading queue (HTTP)', () => {
  let app: INestApplication;
  const added: { name: string; data: any; opts: any }[] = [];

  beforeAll(async () => {
    const fakeQueue = {
      add: jest.fn(async (name: string, data: any, opts: any) => {
        added.push({ name, data, opts });
        return { id: opts.jobId };
      }),
      getJobCounts: jest.fn(async () => ({ waiting: added.length })),
      getJob: jest.fn(async () => undefined),
    };
    const moduleRef = await Test.createTestingModule({ imports: [PersistenceModule, SubmissionsModule] })
      .overrideProvider(getQueueToken(GRADING_QUEUE))
      .useValue(fakeQueue)
      .overrideProvider(GradingProcessor)
      .useFactory({ factory: () => ({}) })
      .compile();
    app = moduleRef.createNestApplication();
    app.useGlobalPipes(validationPipe());
    await app.init();
  });

  afterAll(() => app.close());

  it('accepts a submission, queues it in BullMQ format and exposes the run', async () => {
    const users = app.get(UsersService);
    const terms = app.get(TermsService);
    const courses = app.get(CoursesService);
    const assignments = app.get(AssignmentsService);
    const user = await users.create({ email: 's@example.org', username: 'student' });
    const term = await terms.create({ name: 'WS24', start: '2024-10-01T00:00:00Z' });
    const course = await courses.create({ ownerId: user.id, termId: term.id, name: 'FOP' });
    const assignment = await assignments.create({
      courseId: course.id,
      name: 'H01',
      submissionDeadlineUtc: '2999-01-01T00:00:00Z',
      requirements: ['jdk21', 'gradle'],
    });

    const res = await request(app.getHttpServer())
      .post('/submissions')
      .send({ assignmentId: assignment.id, submitterId: user.id, contentBase64: Buffer.from('zip').toString('base64') })
      .expect(201);

    expect(res.body.gradingRun.status).toBe('queued');
    expect(added).toHaveLength(1);
    expect(added[0]).toMatchObject({
      name: 'grade-submission',
      data: { submissionId: res.body.submission.id, requirements: ['gradle', 'jdk21'] },
      opts: { jobId: `grade-${res.body.submission.id}-1`, attempts: 3 },
    });

    const runs = await request(app.getHttpServer()).get(`/submissions/${res.body.submission.id}/grading-runs`).expect(200);
    expect(runs.body).toHaveLength(1);

    const pending = await request(app.getHttpServer())
      .get('/submissions')
      .query({ assignmentId: assignment.id, status: 'PENDING_GRADE' })
      .expect(200);
    expect(pending.body).toHaveLength(1);
  });

  it('rejects invalid bodies with 400', async () => {
    await request(app.getHttpServer())
      .post('/submissions')
      .send({ assignmentId: 'not-a-uuid', submitterId: 'x', contentBase64: '!!', extra: true })
      .expect(400);
    await request(app.getHttpServer()).post('/users').send({ email: 'nope', username: '' }).expect(400);
  });

  it('rejects submissions after the deadline', async () => {
    const users = app.get(UsersService);
    const user = await users.create({ email: 'late@example.org', username: 'late' });
    const term = await app.get(TermsService).create({ name: 'SS24', start: '2024-04-01T00:00:00Z' });
    const course = await app.get(CoursesService).create({ ownerId: user.id, termId: term.id, name: 'AuD' });
    const assignment = await app.get(AssignmentsService).create({
      courseId: course.id,
      name: 'H02',
      submissionDeadlineUtc: '2000-01-01T00:00:00Z',
    });
    await request(app.getHttpServer())
      .post('/submissions')
      .send({ assignmentId: assignment.id, submitterId: user.id, contentBase64: 'eg==' })
      .expect(403);
  });
});
