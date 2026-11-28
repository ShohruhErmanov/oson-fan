import { z } from 'zod';

/** Slug: lowercase latin letters, digits and dashes. Stable once published (QR codes). */
export const slugSchema = z
  .string()
  .min(2)
  .max(80)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug faqat kichik lotin harflari, raqamlar va '-' dan iborat bo'lishi kerak");

export const hexColorSchema = z.string().regex(/^#[0-9a-f]{6}$/i, "Rang #RRGGBB ko'rinishida bo'lishi kerak");

export const publicationStatusSchema = z.enum(['draft', 'in_review', 'published', 'archived']);

export const modelComponentSchema = z.object({
  id: z.string().regex(/^[a-z0-9_]+$/),
  name: z.string().min(1),
  color: hexColorSchema,
  description: z.string().nullable(),
});

export const structureItemSchema = z.object({
  label: z.string().nullable(),
  color: hexColorSchema.nullable(),
  text: z.string().min(1),
});

export const answerOptionSchema = z.object({
  id: z.string().min(1),
  text: z.string().min(1),
  correct: z.boolean(),
});

export const questionSchema = z
  .object({
    id: z.string().min(1),
    type: z.enum(['single_choice', 'true_false', 'multiple_choice']),
    prompt: z.string().min(1),
    options: z.array(answerOptionSchema).min(2),
    explanation: z.string().nullable(),
  })
  .superRefine((q, ctx) => {
    const correct = q.options.filter((o) => o.correct).length;
    if (q.type !== 'multiple_choice' && correct !== 1) {
      ctx.addIssue({ code: 'custom', message: `"${q.id}" savolida aynan bitta to'g'ri javob bo'lishi kerak` });
    }
    if (q.type === 'multiple_choice' && correct < 1) {
      ctx.addIssue({ code: 'custom', message: `"${q.id}" savolida kamida bitta to'g'ri javob bo'lishi kerak` });
    }
    if (new Set(q.options.map((o) => o.id)).size !== q.options.length) {
      ctx.addIssue({ code: 'custom', message: `"${q.id}" savolida variant id lari takrorlangan` });
    }
  });

export const topicModelSchema = z.object({
  type: z.string().min(1),
  /** Public path or absolute HTTPS URL of a GLB file. Never a blob: URL. */
  url: z.string().refine((u) => u.startsWith('/') || u.startsWith('https://'), 'Model URL / yoki https:// bilan boshlanishi kerak'),
  hasNet: z.boolean(),
  explodable: z.boolean(),
});

export const topicSchema = z.object({
  legacyId: z.number().int().positive().nullable(),
  slug: slugSchema,
  subjectSlug: slugSchema,
  grade: z.number().int().min(1).max(11),
  order: z.number().int(),
  shortName: z.string().min(1),
  title: z.string().min(1),
  subjectLabel: z.string().min(1),
  description: z.string().min(1),
  structure: z.object({ heading: z.string(), items: z.array(structureItemSchema) }),
  fact: z.string().nullable(),
  formula: z.string().nullable(),
  model: topicModelSchema,
  components: z.array(modelComponentSchema),
  quiz: z.array(questionSchema),
  status: publicationStatusSchema,
});

export const subjectSchema = z.object({
  slug: slugSchema,
  name: z.string().min(1),
  description: z.string(),
  icon: z.string(),
  color: hexColorSchema,
  order: z.number().int(),
});

// ---- Auth DTO schemas (shared by web forms and API validation) ----

export const passwordSchema = z
  .string()
  .min(8, "Parol kamida 8 belgidan iborat bo'lishi kerak")
  .max(128, 'Parol juda uzun')
  .regex(/[A-Za-z]/, "Parolda kamida bitta harf bo'lishi kerak")
  .regex(/[0-9]/, "Parolda kamida bitta raqam bo'lishi kerak");

export const registerSchema = z.object({
  email: z.string().trim().toLowerCase().email("Email noto'g'ri"),
  password: passwordSchema,
  fullName: z.string().trim().min(2, 'Ism juda qisqa').max(120),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Email noto'g'ri"),
  password: z.string().min(1, 'Parolni kiriting').max(128),
});

export const refreshSchema = z.object({
  refreshToken: z.string().min(20),
});

export const quizSubmissionSchema = z.object({
  topicSlug: slugSchema,
  durationSeconds: z.number().int().min(0).max(24 * 3600),
  answers: z
    .array(z.object({ questionId: z.string().min(1), optionIds: z.array(z.string().min(1)).max(10) }))
    .max(200),
});

/** Viewer capabilities for a published model variant. Components use the lesson's existing IDs. */
export const arModelSchema = z.object({
  id: z.string().min(1),
  glb: z.string().regex(/^\/models\/(?:[a-z0-9_-]+\/)*[a-z0-9_-]+\.glb$/i),
  usdz: z.string().regex(/^\/models\/(?:[a-z0-9_-]+\/)*[a-z0-9_-]+\.usdz$/i).optional(),
  scale: z.object({ min: z.number().positive(), initial: z.number().positive(), max: z.number().positive() })
    .refine(({ min, initial, max }) => min <= initial && initial <= max),
  rotation: z.boolean(),
  explodable: z.boolean(),
  components: z.array(modelComponentSchema).refine((parts) => new Set(parts.map((part) => part.id)).size === parts.length),
});
