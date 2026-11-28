/**
 * HTTP-level tests of the real Nest application (guards, pipes, helmet, CORS, routing)
 * with PrismaService replaced by an in-memory fake. They verify authentication,
 * RBAC and validation without needing PostgreSQL. Database integration tests run
 * separately once a test database is available (docs/DEVELOPMENT_ROADMAP.md).
 */
import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { loadEnv } from '../src/config/env';
import { PrismaService } from '../src/prisma/prisma.service';

const SECRET = 'test-secret-that-is-long-enough-1234567890';
Object.assign(process.env, {
  NODE_ENV: 'test',
  DATABASE_URL: 'postgresql://unused/test',
  JWT_ACCESS_SECRET: SECRET,
  CORS_ORIGINS: 'http://localhost:5173',
  AUTH_RATE_LIMIT_PER_MINUTE: '1000',
  RATE_LIMIT_PER_MINUTE: '1000',
});

const users = new Map<string, any>();
const refreshTokens: any[] = [];
const fakePrisma = {
  user: {
    findUnique: jest.fn(async ({ where }) => [...users.values()].find((u) => u.email === where.email || u.id === where.id) ?? null),
    findFirst: jest.fn(async ({ where }) => users.get(where.id) ?? null),
    create: jest.fn(async ({ data }) => {
      const u = { id: `00000000-0000-4000-8000-00000000000${users.size + 1}`, isActive: true, deletedAt: null, ...data };
      delete u.studentProfile;
      users.set(u.id, u);
      return u;
    }),
    update: jest.fn(async ({ where, data }) => Object.assign(users.get(where.id), data)),
    findMany: jest.fn(async () => [...users.values()].map(({ passwordHash, ...u }) => u)),
    count: jest.fn(async () => users.size),
  },
  refreshToken: {
    create: jest.fn(async ({ data }) => {
      const t = { id: String(refreshTokens.length + 1), revokedAt: null, ...data };
      refreshTokens.push(t);
      return t;
    }),
    findUnique: jest.fn(async ({ where }) => {
      const t = refreshTokens.find((r) => r.tokenHash === where.tokenHash);
      return t ? { ...t, user: users.get(t.userId) } : null;
    }),
    update: jest.fn(async ({ where, data }) => Object.assign(refreshTokens.find((r) => r.id === where.id), data)),
    updateMany: jest.fn(async ({ where, data }) => {
      refreshTokens.filter((r) => (where.userId ? r.userId === where.userId : r.tokenHash === where.tokenHash) && !r.revokedAt).forEach((r) => Object.assign(r, data));
      return { count: 1 };
    }),
  },
  schoolClass: { findFirst: jest.fn(async ({ where }) => (where.id === CLASS_ID ? { id: CLASS_ID } : null)), findMany: jest.fn(async () => []) },
  classTeacher: { findFirst: jest.fn(async ({ where }) => (where.teacher.userId === TEACHER_OWNER ? { classId: where.classId } : null)) },
  studentProfile: { findMany: jest.fn(async () => [{ userId: 'x', totalXp: 10, currentStreak: 1, user: { fullName: 'Ali' } }]) },
  topic: { findMany: jest.fn(async () => []), count: jest.fn(async () => 0), findFirst: jest.fn(async (_args: unknown): Promise<{ id: string } | null> => null) },
  qRCode: {
    upsert: jest.fn(async () => ({ id: 'qr-heart', isActive: true })),
    findMany: jest.fn(async () => [{ topic: { slug: 'odam-yuragi' }, _count: { scans: 1 } }]),
  },
  qRScanEvent: { create: jest.fn(async () => ({})) },
  $queryRaw: jest.fn(async () => [{ 1: 1 }]),
  $disconnect: jest.fn(),
};

const CLASS_ID = '11111111-1111-4111-8111-111111111111';
const TEACHER_OWNER = '22222222-2222-4222-8222-222222222222';
const TEACHER_OTHER = '33333333-3333-4333-8333-333333333333';

describe('OSON FAN API (e2e, fake DB)', () => {
  let app: INestApplication;
  let jwt: JwtService;
  const token = (sub: string, role: string) => jwt.sign({ sub, email: `${sub}@t.uz`, role, typ: 'access' }, { secret: SECRET, expiresIn: 300 });

  beforeAll(async () => {
    const mod = await Test.createTestingModule({ imports: [AppModule] }).overrideProvider(PrismaService).useValue(fakePrisma).compile();
    app = mod.createNestApplication();
    configureApp(app, loadEnv());
    await app.init();
    jwt = new JwtService();
  });

  afterAll(() => app.close());

  it('serves public lesson endpoints without login', async () => {
    await request(app.getHttpServer()).get('/api/v1/topics').expect(200).expect((r) => expect(r.body).toMatchObject({ items: [], total: 0 }));
    await request(app.getHttpServer()).get('/api/v1/health').expect(200);
  });

  it('returns 404 for unknown topics and 400 for malformed slugs', async () => {
    await request(app.getHttpServer()).get('/api/v1/topics/mavjud-emas').expect(404);
    await request(app.getHttpServer()).get('/api/v1/topics/Bad_Slug!').expect(400);
  });

  it('records anonymous QR openings and exposes aggregate counts', async () => {
    fakePrisma.topic.findFirst.mockResolvedValueOnce({ id: 'heart-id' });
    await request(app.getHttpServer()).post('/api/v1/qr-scans/odam-yuragi').expect(204);
    expect(fakePrisma.qRCode.upsert).toHaveBeenCalledWith(expect.objectContaining({
      where: { code: 'topic:odam-yuragi' },
    }));
    expect(fakePrisma.qRScanEvent.create).toHaveBeenCalledWith({ data: { qrCodeId: 'qr-heart' } });
    await request(app.getHttpServer()).get('/api/v1/qr-scans').expect(200, { 'odam-yuragi': 1 });

    await request(app.getHttpServer()).post('/api/v1/qr-scans/mavjud-emas').expect(404);
    await request(app.getHttpServer()).post('/api/v1/qr-scans/Bad_Slug!').expect(400);
    expect(fakePrisma.qRScanEvent.create).toHaveBeenCalledTimes(1);
  });

  it('sets secure HTTP headers', async () => {
    const r = await request(app.getHttpServer()).get('/api/v1/health');
    expect(r.headers['x-content-type-options']).toBe('nosniff');
    expect(r.headers['x-powered-by']).toBeUndefined();
  });

  it('only allows configured CORS origins', async () => {
    const ok = await request(app.getHttpServer()).get('/api/v1/health').set('Origin', 'http://localhost:5173');
    expect(ok.headers['access-control-allow-origin']).toBe('http://localhost:5173');
    const bad = await request(app.getHttpServer()).get('/api/v1/health').set('Origin', 'https://evil.example');
    expect(bad.headers['access-control-allow-origin']).toBeUndefined();
  });

  describe('auth', () => {
    it('rejects invalid registration input', async () => {
      const r = await request(app.getHttpServer()).post('/api/v1/auth/register').send({ email: 'not-an-email', password: '123', fullName: 'A' }).expect(400);
      expect(r.body.errors.length).toBeGreaterThan(0);
    });

    it('registers a STUDENT (role cannot be self-assigned), hashes the password, logs in and rotates refresh tokens', async () => {
      const reg = await request(app.getHttpServer())
        .post('/api/v1/auth/register')
        .send({ email: 'Ali@Maktab.uz', password: 'parol1234', fullName: 'Ali Valiyev', role: 'ADMIN' })
        .expect(201);
      expect(reg.body.user).toMatchObject({ email: 'ali@maktab.uz', role: 'STUDENT' });
      const stored = [...users.values()].find((u) => u.email === 'ali@maktab.uz');
      expect(stored.passwordHash).toMatch(/^\$argon2id\$/);
      expect(stored.passwordHash).not.toContain('parol1234');

      await request(app.getHttpServer()).post('/api/v1/auth/login').send({ email: 'ali@maktab.uz', password: 'wrong-pass1' }).expect(401);
      const login = await request(app.getHttpServer()).post('/api/v1/auth/login').send({ email: 'ali@maktab.uz', password: 'parol1234' }).expect(200);
      const { accessToken, refreshToken } = login.body.tokens;

      await request(app.getHttpServer()).get('/api/v1/users/me').set('Authorization', `Bearer ${accessToken}`).expect(200);

      const refreshed = await request(app.getHttpServer()).post('/api/v1/auth/refresh').send({ refreshToken }).expect(200);
      expect(refreshed.body.refreshToken).not.toBe(refreshToken);
      // Reusing a rotated token is rejected (and revokes the session family).
      await request(app.getHttpServer()).post('/api/v1/auth/refresh').send({ refreshToken }).expect(401);
      await request(app.getHttpServer()).post('/api/v1/auth/refresh').send({ refreshToken: refreshed.body.refreshToken }).expect(401);
    });

    it('rejects missing, forged and refresh-typed tokens', async () => {
      await request(app.getHttpServer()).get('/api/v1/users/me').expect(401);
      const forged = new JwtService().sign({ sub: 'x', role: 'ADMIN', typ: 'access' }, { secret: 'another-secret-another-secret-123456' });
      await request(app.getHttpServer()).get('/api/v1/users/me').set('Authorization', `Bearer ${forged}`).expect(401);
      const wrongType = jwt.sign({ sub: 'x', role: 'ADMIN', typ: 'refresh' }, { secret: SECRET });
      await request(app.getHttpServer()).get('/api/v1/admin/users').set('Authorization', `Bearer ${wrongType}`).expect(401);
    });
  });

  describe('RBAC', () => {
    it('student cannot access admin endpoints', async () => {
      await request(app.getHttpServer()).get('/api/v1/admin/users').set('Authorization', `Bearer ${token('s1', 'STUDENT')}`).expect(403);
      await request(app.getHttpServer())
        .patch('/api/v1/admin/topics/piramida/status')
        .set('Authorization', `Bearer ${token('s1', 'STUDENT')}`)
        .send({ status: 'archived' })
        .expect(403);
    });

    it('teacher cannot access admin endpoints', async () => {
      await request(app.getHttpServer()).get('/api/v1/admin/users').set('Authorization', `Bearer ${token(TEACHER_OWNER, 'TEACHER')}`).expect(403);
    });

    it('admin can list users without password hashes', async () => {
      const r = await request(app.getHttpServer()).get('/api/v1/admin/users').set('Authorization', `Bearer ${token('a1', 'ADMIN')}`).expect(200);
      expect(JSON.stringify(r.body)).not.toContain('passwordHash');
    });

    it('teacher sees students only of classes they are assigned to', async () => {
      await request(app.getHttpServer()).get(`/api/v1/classes/${CLASS_ID}/students`).set('Authorization', `Bearer ${token(TEACHER_OWNER, 'TEACHER')}`).expect(200);
      await request(app.getHttpServer()).get(`/api/v1/classes/${CLASS_ID}/students`).set('Authorization', `Bearer ${token(TEACHER_OTHER, 'TEACHER')}`).expect(403);
      await request(app.getHttpServer()).get(`/api/v1/classes/${CLASS_ID}/students`).set('Authorization', `Bearer ${token('s1', 'STUDENT')}`).expect(403);
    });

    it('students cannot submit quiz attempts anonymously', async () => {
      await request(app.getHttpServer()).post('/api/v1/quiz-attempts').send({ topicSlug: 'piramida', durationSeconds: 10, answers: [] }).expect(401);
    });
  });
});
