import * as db from '../../src/db';
import { inicializarBase } from '../../src/inicializar';

/**
 * Helpers de base de datos para los tests nuevos (GraphQL).
 *
 * Con NODE_ENV=test la base es pg-mem (en memoria): cada archivo de test corre
 * en su propio proceso (isolate en vitest.config.ts), así que arranca con una
 * base vacía con el esquema de docker/initdb/01-esquema.sql.
 */

/** Carga los usuarios de prueba y el catálogo. Es idempotente. */
export async function prepararBase(): Promise<void> {
  await inicializarBase();
}

/**
 * Vuelve la base al estado recién creado (solo tablas vacías) y la vuelve a
 * sembrar. Sirve para que cada test arranque con los mismos datos.
 * Solo funciona con la base en memoria.
 */
export async function restaurarBase(): Promise<void> {
  db.restaurarBaseEnMemoria();
  await inicializarBase();
}

/** Cierra el pool. Usar en un afterAll de cada archivo que toque la base. */
export async function cerrarBase(): Promise<void> {
  await db.pool.end();
}
