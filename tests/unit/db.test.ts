import { describe, it, expect, afterAll } from 'vitest';
import * as db from '../../src/db';
import { cerrarBase } from '../helpers/base';

afterAll(cerrarBase);

describe('F1 · Base de test en memoria y contador de consultas', () => {
  it('CA-8: con NODE_ENV=test la base es en memoria y tiene el esquema', async () => {
    expect(db.enMemoria).toBe(true);

    const { rows } = await db.query<{ total: number }>('SELECT COUNT(*)::int AS total FROM productos');

    expect(rows).toHaveLength(1);
  });

  it('CA-9: el contador cuenta cada consulta y vuelve a 0 al reiniciarlo', async () => {
    db.contadorConsultas.reiniciar();

    await db.query('SELECT 1');
    await db.query('SELECT 1');
    await db.query('SELECT 1');

    expect(db.contadorConsultas.valor()).toBe(3);
    db.contadorConsultas.reiniciar();
    expect(db.contadorConsultas.valor()).toBe(0);
  });
});
