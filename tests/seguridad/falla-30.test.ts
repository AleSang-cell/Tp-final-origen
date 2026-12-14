/**
 * Falla 30: autorización en el campo Mesa.pedidos (spec f1-falla-30).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import * as db from '../../src/db';
import { cerrarBase, prepararBase } from '../helpers/base';
import { codigoDeError, ejecutar, type Como } from '../helpers/graphql';

const PEDIDOS_DE_LA_MESA = `
  query Seguimiento($id: ID!) {
    pedido(id: $id) { mesa { pedidos { id } } }
  }
`;

interface Seguimiento {
  pedido: { mesa: { numero?: number; pedidos?: { id: string }[] } | null } | null;
}

let ids: string[];

async function crearPedidoEnMesa4(): Promise<string> {
  const { rows } = await db.query<{ id: number }>('SELECT id FROM productos WHERE nombre = $1', [
    'Muffin de chocolate',
  ]);
  const resultado = await ejecutar<{ crearPedido: { id: string } }>(
    `mutation CrearPedido($input: NuevoPedidoInput!) {
      crearPedido(input: $input) { id }
    }`,
    { input: { mesaId: 4, items: [{ productoId: String(rows[0].id), cantidad: 1 }] } }
  );
  if (!resultado.data) throw new Error('No se pudo crear el pedido de prueba');
  return resultado.data.crearPedido.id;
}

const consultar = (como: Como, operacion = PEDIDOS_DE_LA_MESA) =>
  ejecutar<Seguimiento>(operacion, { id: ids[0] }, { como });

/** El otro pedido de la mesa no aparece en ninguna parte de la respuesta. */
function esperarSinDatosAjenos(resultado: Awaited<ReturnType<typeof consultar>>): void {
  expect(resultado.data?.pedido?.mesa?.pedidos).toBeUndefined();
  expect(JSON.stringify(resultado.data ?? null)).not.toContain(`"${ids[1]}"`);
}

beforeAll(async () => {
  await prepararBase();
  ids = [await crearPedidoEnMesa4(), await crearPedidoEnMesa4()];
});

afterAll(cerrarBase);

describe('falla 30: Mesa.pedidos', () => {
  it.each<[string, Como, string]>([
    ['CA-1', 'anonimo', 'UNAUTHENTICATED'],
    ['CA-2', 'cliente', 'FORBIDDEN'],
  ])('%s: %s no llega a los pedidos de la mesa', async (_ca, como, codigo) => {
    const resultado = await consultar(como);

    expect(codigoDeError(resultado)).toBe(codigo);
    esperarSinDatosAjenos(resultado);
  });

  it.each<Como>(['mozo', 'barista', 'admin'])('CA-3: %s ve los pedidos de la mesa', async (como) => {
    const resultado = await consultar(como);

    expect(resultado.errors).toBeUndefined();
    expect(resultado.data?.pedido?.mesa?.pedidos?.map((p) => p.id)).toEqual(ids);
  });

  it('CA-4: un alias no saltea el control', async () => {
    const resultado = await consultar(
      'anonimo',
      `query Seguimiento($id: ID!) {
        pedido(id: $id) {
          mesa {
            abiertos: pedidos(estado: PENDIENTE) { id }
            listos: pedidos(estado: LISTO) { id }
          }
        }
      }`
    );

    expect(codigoDeError(resultado)).toBe('UNAUTHENTICATED');
    expect(JSON.stringify(resultado.data ?? null)).not.toMatch(/abiertos|listos/);
  });

  it('CA-5: un anónimo ve su número de mesa', async () => {
    const resultado = await consultar(
      'anonimo',
      'query Seguimiento($id: ID!) { pedido(id: $id) { mesa { numero } } }'
    );

    expect(resultado.errors).toBeUndefined();
    expect(resultado.data?.pedido?.mesa?.numero).toBe(4);
  });
});
