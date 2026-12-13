/**
 * Batería del TP4 migrada a GraphQL: pedidos (spec f1-pedidos-crear).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import * as db from '../../src/db';
import { cerrarBase, prepararBase } from '../helpers/base';
import { codigoDeError, ejecutar } from '../helpers/graphql';

const CREAR_PEDIDO = `
  mutation CrearPedido($input: NuevoPedidoInput!) {
    crearPedido(input: $input) { id }
  }
`;

const crearConProducto = (productoId: string) =>
  ejecutar(CREAR_PEDIDO, { input: { items: [{ productoId, cantidad: 1 }] } });

beforeAll(prepararBase);
afterAll(cerrarBase);

describe('crearPedido: inyección y mensajes', () => {
  it('CA-15: una cadena maliciosa como id no ejecuta SQL', async () => {
    const resultado = await crearConProducto('1; DROP TABLE pedidos; --');

    expect(codigoDeError(resultado)).toBe('BAD_USER_INPUT');
    await expect(db.query('SELECT id FROM pedidos')).resolves.toBeDefined();
  });

  it('CA-16: el mensaje de error no refleja la entrada', async () => {
    const resultado = await crearConProducto('<script>alert(1)</script>');

    expect(codigoDeError(resultado)).toBe('BAD_USER_INPUT');
    expect(resultado.errors?.[0]?.message).not.toContain('<script>');
  });
});

describe('pedidos: filtros', () => {
  it('CA-20 (f1-cola-barra): el filtro de mesa no permite inyección', async () => {
    const antes = await db.query('SELECT id FROM pedidos');

    const resultado = await ejecutar(
      'query Cola($mesaId: Int) { pedidos(mesaId: $mesaId) { id } }',
      { mesaId: '4 OR 1=1' },
      { como: 'barista' }
    );

    expect(codigoDeError(resultado)).toBe('BAD_USER_INPUT');
    const despues = await db.query('SELECT id FROM pedidos');
    expect(despues.rows).toHaveLength(antes.rows.length);
  });
});
