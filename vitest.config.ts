import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    // Una sola instancia de graphql, la misma que carga la app con tsx. Sin
    // esto Vite toma index.mjs para src/ y tests/, mientras Apollo y
    // graphql-query-complexity cargan index.js, y graphql-js rechaza un esquema
    // creado por «otra instancia». Solo el paquete exacto, no graphql/….
    alias: [{ find: /^graphql$/, replacement: require.resolve('graphql') }],
  },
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
