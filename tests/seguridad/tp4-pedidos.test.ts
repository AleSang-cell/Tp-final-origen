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
