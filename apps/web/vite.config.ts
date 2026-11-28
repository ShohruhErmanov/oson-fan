/// <reference types="vitest/config" />
import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      // Consume the shared package from source (no build step needed for the web app).
      '@osonfan/shared': fileURLToPath(new URL('../../packages/shared/src/index.ts', import.meta.url)),
    },
  },
  // PORT lets the dev server move when 5173 is taken by another project.
  server: {
    port: Number(process.env.PORT) || 5173,
    host: true,
    proxy: { '/api': 'http://127.0.0.1:3000' },
  },
  preview: { port: 4173, host: true },
  build: {
    target: 'es2020',
    // Three.js is split automatically into the lazily loaded lesson-viewer chunk.
    // (Manual chunks pulled shared deps such as zustand into it and made the home page preload Three.)
    chunkSizeWarningLimit: 1400,
  },
  test: {
    environment: 'jsdom',
    globals: false,
    setupFiles: ['./src/test/setup.ts'],
    css: false,
  },
});
