import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    env: { NODE_ENV: 'test' },
    // Los tests comparten la base de datos: se corre un archivo por vez
    // (equivale al --test-concurrency=1 que se usaba con node:test).
    fileParallelism: false,
    passWithNoTests: true,
    testTimeout: 20000,
    hookTimeout: 20000,
  },
});
