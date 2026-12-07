import fs from 'fs';
import path from 'path';
import { Pool, type QueryResult, type QueryResultRow } from 'pg';
import { newDb, type IBackup } from 'pg-mem';
import config from './config';

/**
 * Acceso a la base de datos.
 *
 * - En desarrollo, Docker y producción usa el PostgreSQL real (pg).
 * - Con NODE_ENV=test usa una base PostgreSQL en memoria (pg-mem) con el
 *   mismo esquema que Docker (docker/initdb/01-esquema.sql). Así `npm test`
 *   corre sin Docker. Para correr los tests contra el PostgreSQL real:
 *   DB_EN_MEMORIA=0.
 *
 * Además cuenta las consultas que pasan por query(): el test de N+1 de la
 * Fase 1 lo usa para demostrar que DataLoader agrupa las consultas.
 */

/** true cuando la base es pg-mem (solo con NODE_ENV=test). */
export const enMemoria = config.nodeEnv === 'test' && process.env.DB_EN_MEMORIA !== '0';

const ESQUEMA_SQL = path.join(__dirname, '..', 'docker', 'initdb', '01-esquema.sql');

let backupEsquema: IBackup | null = null;

function crearPoolEnMemoria(): Pool {
  const memoria = newDb();
  // Solo el esquema: 02-usuario-aplicacion.sql usa CREATE ROLE y GRANT,
  // que pg-mem no soporta y que en memoria no tienen sentido.
  memoria.public.none(fs.readFileSync(ESQUEMA_SQL, 'utf8'));
  backupEsquema = memoria.backup();
  const { Pool: PoolEnMemoria } = memoria.adapters.createPg() as { Pool: typeof Pool };
  return new PoolEnMemoria();
}

function crearPoolPostgres(): Pool {
  const nuevo = new Pool({
    host: config.db.host,
    port: config.db.port,
    database: config.db.database,
    user: config.db.user,
    password: config.db.password,
    max: 10,
    idleTimeoutMillis: 30000,
  });
  nuevo.on('error', (err) => {
    console.error('[db] error inesperado en el pool:', err.message);
  });
  return nuevo;
}

export const pool: Pool = enMemoria ? crearPoolEnMemoria() : crearPoolPostgres();

/**
 * Vuelve la base en memoria al estado recién creado: el esquema, sin datos.
 * Pensado para las mutaciones resetear/sembrar de los E2E y para los tests.
 */
export function restaurarBaseEnMemoria(): void {
  if (!backupEsquema) {
    throw new Error('restaurarBaseEnMemoria() solo funciona con la base en memoria (NODE_ENV=test)');
  }
  backupEsquema.restore();
}

// --- Contador de consultas ---------------------------------------------------

let consultasEjecutadas = 0;

export const contadorConsultas = {
  /** Cantidad de consultas ejecutadas con query() desde el último reinicio. */
  valor: (): number => consultasEjecutadas,
  reiniciar: (): void => {
    consultasEjecutadas = 0;
  },
};

/**
 * Ejecuta una consulta y devuelve el resultado de `pg`.
 * @param text   Consulta SQL parametrizada ($1, $2, ...). Nunca concatenar valores.
 * @param params Valores de los parámetros
 *
 * El tipo `T` describe la forma de cada fila: `db.query<Producto>(...)`.
 */
export async function query<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params: unknown[] = []
): Promise<QueryResult<T>> {
  consultasEjecutadas += 1;
  return pool.query<T>(text, params);
}
