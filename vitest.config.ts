import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    env: { NODE_ENV: 'test' },
    // Los tests comparten la base de datos: se corre un archivo por vez
    // (equivale al --test-concurrency=1 que se usaba con node:test).
    fileParallelism: false,
    // Cada archivo corre en un proceso aislado. NO pasar a false: el rate
    // limiting es un contador en memoria y la batería de fuerza bruta
    // bloquearía los logins de los demás archivos.
    isolate: true,
    passWithNoTests: true,
    testTimeout: 20000,
    hookTimeout: 20000,
  },
});
