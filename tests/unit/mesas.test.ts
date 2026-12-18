/**
 * Tabla de mesas y pedidos de GraphQL (specs f1-pedidos-crear y f1-limpieza-pedidos).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import * as db from '../../src/db';
import { cerrarBase, prepararBase } from '../helpers/base';
import { ejecutar } from '../helpers/graphql';

beforeAll(prepararBase);
afterAll(cerrarBase);

describe('mesas', () => {
  it('CA-17: la base tiene las mesas 1 a 12', async () => {
    const { rows } = await db.query<{ numero: number }>('SELECT numero FROM mesas ORDER BY numero');

    expect(rows.map((r) => r.numero)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  });

  it('CA-18: un pedido de GraphQL guarda la mesa por id', async () => {
    const { rows: productos } = await db.query<{ id: number }>('SELECT id FROM productos LIMIT 1');
    const resultado = await ejecutar<{ crearPedido: { id: string } }>(
      `mutation CrearPedido($input: NuevoPedidoInput!) {
        crearPedido(input: $input) { id }
      }`,
      { input: { mesaId: 4, items: [{ productoId: String(productos[0].id), cantidad: 1 }] } }
    );
    const { rows: mesa } = await db.query<{ id: number }>('SELECT id FROM mesas WHERE numero = 4');

    const { rows } = await db.query<{ mesa: string | null; mesa_id: number | null }>(
      'SELECT mesa, mesa_id FROM pedidos WHERE id = $1',
      [resultado.data?.crearPedido.id]
    );

    expect(rows).toEqual([{ mesa: null, mesa_id: mesa[0].id }]);
  });
});
