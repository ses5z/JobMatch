import { defineConfig } from 'vite';

export default defineConfig({
  base: '/JobMatch/',
  build: { target: 'es2022', chunkSizeWarningLimit: 900 },
  test: {
    include: ['tests/unit/**/*.test.js'],
    coverage: {
      provider: 'v8',
      include: ['src/core/**/*.js'],
      reporter: ['text', 'html', 'json-summary'],
      thresholds: { lines: 85 },
    },
  },
});
