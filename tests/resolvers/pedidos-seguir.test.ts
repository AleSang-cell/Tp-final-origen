/**
 * Query pedido(id) (spec f1-pedidos-seguir).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import * as db from '../../src/db';
import { cerrarBase, prepararBase } from '../helpers/base';
import { codigoDeError, ejecutar, type Como, type ResultadoGraphQL } from '../helpers/graphql';

interface PedidoConsultado {
  pedido: {
    id: string;
    estado: string;
    total: number;
    items: {
      cantidad: number;
      subtotal: number;
      producto: { nombre: string; precio: number };
    }[];
  } | null;
}

const SEGUIR_PEDIDO = `
  query SeguirPedido($id: ID!) {
    pedido(id: $id) {
      id
      estado
      total
      items { cantidad subtotal producto { nombre precio } }
    }
  }
`;

let pedidoId: string;

async function idDeProducto(nombre: string): Promise<string> {
  const { rows } = await db.query<{ id: number }>('SELECT id FROM productos WHERE nombre = $1', [
    nombre,
  ]);
  return String(rows[0].id);
}

/** El pedido de ejemplo de la consigna: dos expresos y un muffin. */
async function crearPedidoDeEjemplo(): Promise<string> {
  const resultado = await ejecutar<{ crearPedido: { id: string } }>(
    `mutation CrearPedido($input: NuevoPedidoInput!) {
      crearPedido(input: $input) { id }
    }`,
    {
      input: {
        items: [
          { productoId: await idDeProducto('Espresso Mediano Colombia'), cantidad: 2 },
          { productoId: await idDeProducto('Muffin de chocolate'), cantidad: 1 },
        ],
      },
    }
  );
  if (!resultado.data) throw new Error('No se pudo crear el pedido de prueba');
  return resultado.data.crearPedido.id;
}

function seguir(id: string, como: Como = 'anonimo'): Promise<ResultadoGraphQL<PedidoConsultado>> {
  return ejecutar<PedidoConsultado>(SEGUIR_PEDIDO, { id }, { como });
}

beforeAll(async () => {
  await prepararBase();
  pedidoId = await crearPedidoDeEjemplo();
});

afterAll(cerrarBase);

describe('pedido(id)', () => {
  it('CA-1: un anónimo ve su pedido recién creado', async () => {
    const resultado = await seguir(pedidoId);

    expect(resultado.errors).toBeUndefined();
    expect(resultado.data?.pedido).toMatchObject({
      id: pedidoId,
      estado: 'PENDIENTE',
      total: 17220,
    });
    expect(resultado.data?.pedido?.items.map((i) => i.cantidad)).toEqual([2, 1]);
  });

  it('CA-2: los ítems traen producto, cantidad y subtotal', async () => {
    const resultado = await seguir(pedidoId);

    expect(resultado.data?.pedido?.items[0]).toEqual({
      cantidad: 2,
      subtotal: 14720,
      producto: { nombre: 'Espresso Mediano Colombia', precio: 7360 },
    });
  });

  it('CA-3: el estado se muestra con el nombre del esquema', async () => {
    const id = await crearPedidoDeEjemplo();
    await db.query('UPDATE pedidos SET estado = $1 WHERE id = $2', ['preparando', Number(id)]);

    const resultado = await seguir(id);

    expect(resultado.data?.pedido?.estado).toBe('EN_PREPARACION');
  });

  it.each<Como>(['cliente', 'mozo', 'barista', 'admin'])(
    'CA-4: un usuario %s recibe el mismo pedido',
    async (como) => {
      const resultado = await seguir(pedidoId, como);

      expect(resultado.errors).toBeUndefined();
      expect(resultado.data?.pedido).toMatchObject({ id: pedidoId, total: 17220 });
    }
  );

  it('CA-5: un id inexistente devuelve null sin errores', async () => {
    const resultado = await seguir('999999');

    expect(resultado.errors).toBeUndefined();
    expect(resultado.data?.pedido).toBeNull();
  });

  it('CA-6: un id con formato inválido devuelve null sin error interno', async () => {
    const resultado = await seguir('abc');

    expect(resultado.data?.pedido).toBeNull();
    expect(codigoDeError(resultado)).not.toBe('INTERNAL_SERVER_ERROR');
  });

  it('CA-7: una cadena maliciosa como id no ejecuta SQL ni devuelve otro pedido', async () => {
    const antes = await db.query('SELECT id FROM pedidos');

    const resultado = await seguir('1 OR 1=1');

    expect(resultado.data?.pedido).toBeNull();
    const despues = await db.query('SELECT id FROM pedidos');
    expect(despues.rows).toHaveLength(antes.rows.length);
  });
});
