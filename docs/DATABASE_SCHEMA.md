# OSON FAN — Database Schema

Source of truth: [`apps/api/prisma/schema.prisma`](../apps/api/prisma/schema.prisma).
Initial migration: `apps/api/prisma/migrations/20261126000000_init/migration.sql` (27 tables, generated with `prisma migrate diff`; **not yet applied to a live database** in this environment).

Conventions: UUID primary keys · snake_case tables/columns · `created_at`/`updated_at` · `deleted_at` soft delete on user-managed entities referenced by history (users, schools, classes, subjects, topics, assignments) · enums for small fixed sets.

## Entities

| Area | Table | Key points |
|---|---|---|
| Identity | `users` | unique email, argon2id `password_hash`, `role` enum, `is_active`, soft delete |
| | `refresh_tokens` | SHA-256 hash only, expiry, revocation (rotation + reuse detection) |
| Organisation | `schools` | name, region, district |
| | `classes` (`SchoolClass`) | unique (school, name), grade level |
| | `teacher_profiles` | 1:1 user, school |
| | `class_teachers` | **authorization boundary**: which teacher manages which class |
| | `student_profiles` | 1:1 user, school/class, XP, streaks |
| Curriculum | `subjects` | unique slug, icon, colour, order, status |
| | `grades` | level 1–11 |
| | `topics` | unique slug (QR), unique `legacy_id` (old `?mavzu=N`), subject, grade, model asset, difficulty, duration, status, soft delete; index (subject, status, order) |
| | `topic_contents` | ordered blocks: structure items, formula, fact, explanation, objective |
| 3D | `model_assets` | storage key + public URL (never `blob:`), size, sha256, generator key, has_net, explodable |
| | `model_components` | unique (asset, key); key = glTF node reference |
| | `model_animations` | glTF clip name, duration, step markers |
| Assessment | `quizzes` | per topic, pass threshold |
| | `questions` | stable `key`, 8 question types, explanation, image |
| | `answer_options` | `is_correct`, `match_key` for matching/ordering |
| | `quiz_attempts` | server-scored result, answers JSON, XP awarded; index (user, created_at) |
| Progress | `student_progress` | unique (user, topic), status, best score |
| | `achievements`, `user_achievements` | badge catalogue + earned badges |
| | `favorite_topics` | composite PK (user, topic) |
| QR | `qr_codes` | short unique code, active flag, `replaced_by_id` for re-pointing printed codes |
| | `qr_scan_events` | **anonymous**: timestamp + coarse device family only (no IP, no user) |
| Teaching | `assignments`, `assignment_submissions` | unique (assignment, student) |
| Audit | `audit_logs` | actor, action, entity, metadata JSON; actor set NULL on user deletion |

## Decisions
- **Role as enum, not table**: three fixed roles; permissions live in code (`@Roles`) and ownership checks. A `roles` table would add joins without flexibility we need now. Revisit if custom roles are required.
- **Content blocks table** instead of many nullable columns: lets topics have any number of structure items/formulas and is ready for per-language variants (add a `locale` column later).
- **Correct answers stay in the DB**; the public API strips them.
- **No binaries in PostgreSQL**.

## Seeding
`npm run db:seed -w @osonfan/api` upserts the 5 subjects, 11 grades, 20 topics with content blocks, 20 model assets with 62 components, and quizzes — all from `@osonfan/shared` (the verbatim migration). Optional `SEED_ADMIN_EMAIL`/`SEED_ADMIN_PASSWORD` create the first admin; no default credentials exist. The seed has **not been executed** here (no PostgreSQL available).
