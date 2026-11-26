import { TOPICS } from './content';

/**
 * QR codes printed for the original single-page app point to `?mavzu=N`
 * (N = 1..20, the legacy array position). Those links must keep working forever,
 * so they are mapped to stable slugs here.
 */
export function legacyMavzuToSlug(mavzu: string | null | undefined): string | null {
  if (mavzu == null || !/^\d{1,3}$/.test(mavzu.trim())) return null;
  const id = Number(mavzu.trim());
  return TOPICS.find((t) => t.legacyId === id)?.slug ?? null;
}
