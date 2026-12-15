import {
  NotFoundException,
  ValidationPipe,
  VersioningType,
  type INestApplication,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { Test } from '@nestjs/testing';
import type { Server } from 'node:http';
import request from 'supertest';
import { ResponseFormattingInterceptor } from 'src/common/interceptors/response-formatting.interceptor';
import { JwtStrategy } from 'src/features/auth/strategies/jwt.strategy';
import { AdminFeedbackController } from 'src/features/feedback/controllers/admin-feedback.controller';
import { LearnerFeedbackController } from 'src/features/feedback/controllers/learner-feedback.controller';
import { PublicFeedbackController } from 'src/features/feedback/controllers/public-feedback.controller';
import { FeedbackService } from 'src/features/feedback/services/feedback.service';

describe('Feedback endpoints', () => {
  const courseId = '11000000-0000-4000-8000-000000000000';
  const learnerId = '22000000-0000-4000-8000-000000000000';
  const adminId = '33000000-0000-4000-8000-000000000000';
  const learnerRoute = `/api/v1/learner/course/${courseId}/feedback`;
  const adminRoute = `/api/v1/admin/courses/${courseId}/feedback`;
  const moderationRoute = `${adminRoute}/${learnerId}/visibility`;
  const secret = 'feedback-http-test-key';
  const jwt = new JwtService({ secret });
  const learnerToken = jwt.sign({
    sub: learnerId,
    role: 'LEARNER',
    email: 'learner@example.invalid',
  });
  const adminToken = jwt.sign({
    sub: adminId,
    role: 'ADMIN',
    email: 'admin@example.invalid',
  });
  const feedback = {
    submitFeedback: jest.fn(),
    getPublicFeedback: jest.fn(),
    getPublicRatings: jest.fn(),
    getAdminFeedback: jest.fn(),
    setVisibility: jest.fn(),
  };
  let app: INestApplication<Server>;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [PassportModule.register({ defaultStrategy: 'jwt' })],
      controllers: [
        LearnerFeedbackController,
        PublicFeedbackController,
        AdminFeedbackController,
      ],
      providers: [
        JwtStrategy,
        {
          provide: ConfigService,
          useValue: new ConfigService({ JWT_SECRET: secret }),
        },
        { provide: FeedbackService, useValue: feedback },
      ],
    }).compile();
    app = module.createNestApplication<INestApplication<Server>>();
    app.setGlobalPrefix('api');
    app.enableVersioning({ type: VersioningType.URI });
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
        transformOptions: { enableImplicitConversion: true },
      }),
    );
    app.useGlobalInterceptors(
      new ResponseFormattingInterceptor(app.get(Reflector)),
    );
    await app.init();
  });

  beforeEach(() => jest.resetAllMocks());

  afterAll(async () => {
    await app?.close();
  });

  it('keeps the authenticated learner PUT and existing response envelope', async () => {
    const result = { status: 'ISSUED', certificate: { id: 'certificate' } };
    feedback.submitFeedback.mockResolvedValue(result);

    await request(app.getHttpServer())
      .put(learnerRoute)
      .auth(learnerToken, { type: 'bearer' })
      .send({ rating: 4, comment: ' Good examples ' })
      .expect(200)
      .expect('Cache-Control', 'private, no-store')
      .expect(({ body }) => {
        expect(body).toMatchObject({ success: true, data: result });
      });
    expect(feedback.submitFeedback).toHaveBeenCalledWith(
      { learnerId, courseId },
      expect.objectContaining({ rating: 4, comment: 'Good examples' }),
    );
  });

  it('requires a learner token on the submission route', async () => {
    const http = request(app.getHttpServer());
    await http.put(learnerRoute).send({ rating: 4 }).expect(401);
    await http
      .put(learnerRoute)
      .auth(adminToken, { type: 'bearer' })
      .send({ rating: 4 })
      .expect(403);
    expect(feedback.submitFeedback).not.toHaveBeenCalled();
  });

  it.each(['ANONYMOUS', 'IDENTIFIED'])(
    'accepts %s publication',
    async (publication) => {
      await request(app.getHttpServer())
        .put(learnerRoute)
        .auth(learnerToken, { type: 'bearer' })
        .send({ rating: 5, publication })
        .expect(200);
      expect(feedback.submitFeedback).toHaveBeenCalledWith(
        { learnerId, courseId },
        expect.objectContaining({ publication }),
      );
    },
  );

  it.each([
    { publication: 'PRIVATE' },
    { publication: null },
    { learnerId: adminId },
  ])('rejects unsupported request values %j', async (fields) => {
    await request(app.getHttpServer())
      .put(learnerRoute)
      .auth(learnerToken, { type: 'bearer' })
      .send({ rating: 5, ...fields })
      .expect(400);
    expect(feedback.submitFeedback).not.toHaveBeenCalled();
  });

  it('serves public feedback and batched ratings without credentials', async () => {
    const result = [{ courseId, averageRating: null, ratingCount: 0 }];
    feedback.getPublicRatings.mockResolvedValue(result);

    await request(app.getHttpServer())
      .get(`/api/v1/courses/public/feedback/ratings?ids=${courseId}`)
      .expect(200)
      .expect(({ body }) => expect(body).toMatchObject({ data: result }));
    expect(feedback.getPublicRatings).toHaveBeenCalledWith([courseId]);

    await request(app.getHttpServer())
      .get('/api/v1/courses/public/nestjs-basics/feedback?page=2&limit=10')
      .expect(200);
    expect(feedback.getPublicFeedback).toHaveBeenCalledWith('nestjs-basics', {
      page: 2,
      limit: 10,
    });

    await request(app.getHttpServer())
      .get('/api/v1/courses/public/nestjs-basics/feedback?limit=51')
      .expect(400);
    await request(app.getHttpServer())
      .get('/api/v1/courses/public/Bad%20Slug/feedback')
      .expect(400);
  });

  it('reserves moderation for admins and maps missing entries to 404', async () => {
    const http = request(app.getHttpServer());
    await http.get(adminRoute).expect(401);
    await http
      .get(adminRoute)
      .auth(learnerToken, { type: 'bearer' })
      .expect(403);
    await http.get(adminRoute).auth(adminToken, { type: 'bearer' }).expect(200);
    expect(feedback.getAdminFeedback).toHaveBeenCalledWith(courseId, {
      page: 1,
      limit: 20,
    });

    await http
      .patch(moderationRoute)
      .auth(learnerToken, { type: 'bearer' })
      .send({ visibility: 'HIDDEN' })
      .expect(403);
    await http
      .patch(moderationRoute)
      .auth(adminToken, { type: 'bearer' })
      .send({ visibility: 'HIDDEN' })
      .expect(204);
    expect(feedback.setVisibility).toHaveBeenCalledTimes(1);
    expect(feedback.setVisibility).toHaveBeenCalledWith(
      { courseId, learnerId },
      'HIDDEN',
    );

    feedback.setVisibility.mockRejectedValue(new NotFoundException());
    await http
      .patch(moderationRoute)
      .auth(adminToken, { type: 'bearer' })
      .send({ visibility: 'VISIBLE' })
      .expect(404);
  });
});
