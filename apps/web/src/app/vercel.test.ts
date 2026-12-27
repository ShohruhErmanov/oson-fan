import { readFileSync } from 'node:fs';
import { TOPICS } from '@osonfan/shared';
import { describe, expect, it } from 'vitest';

// Vercel serves existing files first, then applies this rewrite. It mirrors the SPA fallback in nginx.conf.
const { rewrites } = JSON.parse(readFileSync('vercel.json', 'utf8')) as {
  rewrites: { source: string; destination: string }[];
};
const loadsApp = (path: string) =>
  rewrites.some(({ source, destination }) => destination === '/index.html' && new RegExp(`^${source}$`).test(path));

describe('Vercel SPA fallback', () => {
  it.each(TOPICS)('loads the app for the printed QR link of $slug', ({ slug }) => {
    expect(loadsApp(`/t/${slug}`)).toBe(true);
  });

  it.each(['/', '/fan/biologiya', '/topic/piramida', '/qr', '/natijalarim', '/mualliflar'])('loads the app for %s', (path) => {
    expect(loadsApp(path)).toBe(true);
  });

  // A missing model or script must stay a 404, not turn into an HTML page.
  it.each(['/api/v1/qr-scans', '/assets/index.js', '/models/real/heart.glb', '/draco/draco_decoder.wasm'])(
    'does not rewrite %s',
    (path) => {
      expect(loadsApp(path)).toBe(false);
    },
  );
});
