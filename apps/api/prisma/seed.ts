/**
 * Seeds subjects, grades, the 20 migrated topics (verbatim content), their 3D model
 * assets/components and quizzes. Idempotent: safe to run repeatedly (upserts by slug/key).
 *
 * Optional: SEED_ADMIN_EMAIL + SEED_ADMIN_PASSWORD create the first administrator.
 * No default credentials are ever created.
 *
 * Run: npm run db:seed -w @osonfan/api   (requires DATABASE_URL and a migrated database)
 */
import { PrismaClient, type TopicContentKind } from '@prisma/client';
import * as argon2 from 'argon2';
import { SUBJECTS, TOPICS, passwordSchema } from '@osonfan/shared';

const prisma = new PrismaClient();
const STATUS = { draft: 'DRAFT', in_review: 'IN_REVIEW', published: 'PUBLISHED', archived: 'ARCHIVED' } as const;

async function main() {
  for (const s of SUBJECTS) {
    await prisma.subject.upsert({
      where: { slug: s.slug },
      create: { slug: s.slug, name: s.name, description: s.description, icon: s.icon, color: s.color, order: s.order },
      update: { name: s.name, description: s.description, icon: s.icon, color: s.color, order: s.order },
    });
  }
  for (let level = 1; level <= 11; level++) {
    await prisma.grade.upsert({ where: { level }, create: { level, name: `${level}-sinf` }, update: {} });
  }

  for (const t of TOPICS) {
    const subject = await prisma.subject.findUniqueOrThrow({ where: { slug: t.subjectSlug } });
    const grade = await prisma.grade.findUniqueOrThrow({ where: { level: t.grade } });

    const asset = await prisma.modelAsset.upsert({
      where: { storageKey: `models/${t.model.type}.glb` },
      create: { storageKey: `models/${t.model.type}.glb`, publicUrl: t.model.url, generatorKey: t.model.type, hasNet: t.model.hasNet, explodable: t.model.explodable },
      update: { publicUrl: t.model.url, hasNet: t.model.hasNet, explodable: t.model.explodable },
    });
    for (const [order, c] of t.components.entries()) {
      await prisma.modelComponent.upsert({
        where: { modelAssetId_key: { modelAssetId: asset.id, key: c.id } },
        create: { modelAssetId: asset.id, key: c.id, name: c.name, description: c.description, color: c.color, order },
        update: { name: c.name, description: c.description, color: c.color, order },
      });
    }

    const topic = await prisma.topic.upsert({
      where: { slug: t.slug },
      create: {
        slug: t.slug, legacyId: t.legacyId, subjectId: subject.id, gradeId: grade.id, modelAssetId: asset.id,
        title: t.title, shortName: t.shortName, description: t.description, structureHeading: t.structure.heading,
        order: t.order, status: STATUS[t.status], publishedAt: t.status === 'published' ? new Date() : null,
      },
      update: {
        legacyId: t.legacyId, subjectId: subject.id, gradeId: grade.id, modelAssetId: asset.id,
        title: t.title, shortName: t.shortName, description: t.description, structureHeading: t.structure.heading, order: t.order,
      },
    });

    // Lesson content blocks are replaced wholesale from the migrated source.
    await prisma.topicContent.deleteMany({ where: { topicId: topic.id } });
    const blocks: { kind: TopicContentKind; label: string | null; text: string; color: string | null; order: number }[] = [
      ...t.structure.items.map((it, i) => ({ kind: 'STRUCTURE_ITEM' as const, label: it.label, text: it.text, color: it.color, order: i })),
      ...(t.formula ? [{ kind: 'FORMULA' as const, label: null, text: t.formula, color: null, order: 0 }] : []),
      ...(t.fact ? [{ kind: 'FACT' as const, label: null, text: t.fact, color: null, order: 0 }] : []),
    ];
    await prisma.topicContent.createMany({ data: blocks.map((b) => ({ ...b, topicId: topic.id })) });

    const quiz =
      (await prisma.quiz.findFirst({ where: { topicId: topic.id } })) ??
      (await prisma.quiz.create({ data: { topicId: topic.id, title: `${t.shortName} — bilim sinovi` } }));
    for (const [qi, q] of t.quiz.entries()) {
      const question = await prisma.question.upsert({
        where: { quizId_key: { quizId: quiz.id, key: q.id } },
        create: { quizId: quiz.id, key: q.id, type: 'SINGLE_CHOICE', prompt: q.prompt, explanation: q.explanation, order: qi },
        update: { prompt: q.prompt, explanation: q.explanation, order: qi },
      });
      for (const [oi, o] of q.options.entries()) {
        await prisma.answerOption.upsert({
          where: { questionId_key: { questionId: question.id, key: o.id } },
          create: { questionId: question.id, key: o.id, text: o.text, isCorrect: o.correct, order: oi },
          update: { text: o.text, isCorrect: o.correct, order: oi },
        });
      }
    }
  }

  const email = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD;
  if (email && password) {
    passwordSchema.parse(password);
    await prisma.user.upsert({
      where: { email },
      create: { email, fullName: 'Administrator', role: 'ADMIN', passwordHash: await argon2.hash(password, { type: argon2.argon2id }) },
      update: {},
    });
    console.log(`Admin ensured: ${email}`);
  }

  console.log(`Seeded ${SUBJECTS.length} subjects and ${TOPICS.length} topics.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
