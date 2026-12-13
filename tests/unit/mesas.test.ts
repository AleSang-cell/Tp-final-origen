/**
 * Tabla de mesas y convivencia con REST (spec f1-pedidos-crear).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import * as db from '../../src/db';
import * as pedidosService from '../../src/services/pedidos.service';
import { cerrarBase, prepararBase } from '../helpers/base';

beforeAll(prepararBase);
afterAll(cerrarBase);

describe('mesas', () => {
  it('CA-17: la base tiene las mesas 1 a 12', async () => {
    const { rows } = await db.query<{ numero: number }>('SELECT numero FROM mesas ORDER BY numero');

    expect(rows.map((r) => r.numero)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  });

  it('CA-18: REST sigue creando pedidos con la mesa en texto', async () => {
    const creado = await pedidosService.crear({ mesa: '4', cliente: 'Ana', items: [] });

    const { rows } = await db.query<{ mesa: string; mesa_id: number | null }>(
      'SELECT mesa, mesa_id FROM pedidos WHERE id = $1',
      [creado?.id]
    );

    expect(rows).toEqual([{ mesa: '4', mesa_id: null }]);
  });
});
