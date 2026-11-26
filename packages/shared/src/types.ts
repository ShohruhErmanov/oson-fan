import type { z } from 'zod';
import type {
  answerOptionSchema,
  loginSchema,
  modelComponentSchema,
  publicationStatusSchema,
  questionSchema,
  quizSubmissionSchema,
  registerSchema,
  structureItemSchema,
  subjectSchema,
  topicSchema,
} from './schemas';

export type Topic = z.infer<typeof topicSchema>;
export type Subject = z.infer<typeof subjectSchema>;
export type ModelComponent = z.infer<typeof modelComponentSchema>;
export type StructureItem = z.infer<typeof structureItemSchema>;
export type Question = z.infer<typeof questionSchema>;
export type AnswerOption = z.infer<typeof answerOptionSchema>;
export type PublicationStatus = z.infer<typeof publicationStatusSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type QuizSubmission = z.infer<typeof quizSubmissionSchema>;

/** Platform roles. Authorization is always enforced on the API, never only in the UI. */
export const ROLES = ['STUDENT', 'TEACHER', 'ADMIN'] as const;
export type Role = (typeof ROLES)[number];

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  role: Role;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  /** Access token lifetime in seconds. */
  expiresIn: number;
}
