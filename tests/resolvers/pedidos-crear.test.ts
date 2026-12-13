/**
 * Mutación crearPedido (spec f1-pedidos-crear).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import * as db from '../../src/db';
import { cerrarBase, prepararBase } from '../helpers/base';
import { codigoDeError, ejecutar, type ResultadoGraphQL } from '../helpers/graphql';

interface PedidoCreado {
  crearPedido: {
    id: string;
    estado: string;
    total: number;
    mesa: { numero: number } | null;
    items: { cantidad: number; subtotal: number }[];
  };
}

const CREAR_PEDIDO = `
  mutation CrearPedido($input: NuevoPedidoInput!) {
    crearPedido(input: $input) {
      id
      estado
      total
      mesa { numero }
      items { cantidad subtotal }
    }
  }
`;

const PRECIO_EXPRESO = 7360;

let expreso: string;
let muffin: string;

async function idDeProducto(nombre: string): Promise<string> {
  const { rows } = await db.query<{ id: number }>('SELECT id FROM productos WHERE nombre = $1', [
    nombre,
  ]);
  return String(rows[0].id);
}

async function contar(tabla: 'pedidos' | 'pedido_items'): Promise<number> {
  const { rows } = await db.query<{ id: number }>(`SELECT id FROM ${tabla}`);
  return rows.length;
}

function crear(input: unknown): Promise<ResultadoGraphQL<PedidoCreado>> {
  return ejecutar<PedidoCreado>(CREAR_PEDIDO, { input });
}

/** El pedido se rechaza con BAD_USER_INPUT y no deja ninguna fila. */
async function esperarRechazo(input: unknown, mensaje?: string): Promise<void> {
  const pedidos = await contar('pedidos');
  const items = await contar('pedido_items');

  const resultado = await crear(input);

  expect(codigoDeError(resultado)).toBe('BAD_USER_INPUT');
  if (mensaje) expect(resultado.errors?.[0]?.message).toBe(mensaje);
  expect(await contar('pedidos')).toBe(pedidos);
  expect(await contar('pedido_items')).toBe(items);
}

beforeAll(async () => {
  await prepararBase();
  expreso = await idDeProducto('Espresso Mediano Colombia');
  muffin = await idDeProducto('Muffin de chocolate');
});

afterAll(cerrarBase);

describe('crearPedido', () => {
  it('CA-1: un anónimo crea el pedido de ejemplo de la consigna', async () => {
    const resultado = await crear({
      mesaId: 4,
      items: [
        { productoId: expreso, cantidad: 2 },
        { productoId: muffin, cantidad: 1 },
      ],
    });

    expect(resultado.errors).toBeUndefined();
    expect(resultado.data?.crearPedido).toMatchObject({
      estado: 'PENDIENTE',
      total: 17220,
      mesa: { numero: 4 },
    });
  });

  it('CA-2: el total y los subtotales salen de calcularPrecio()', async () => {
    const resultado = await crear({ items: [{ productoId: expreso, cantidad: 3 }] });

    expect(resultado.errors).toBeUndefined();
    expect(resultado.data?.crearPedido.total).toBe(PRECIO_EXPRESO * 3);
    expect(resultado.data?.crearPedido.items).toEqual([
      { cantidad: 3, subtotal: PRECIO_EXPRESO * 3 },
    ]);
  });

  it('CA-3: sin mesa es para retirar en la barra', async () => {
    const resultado = await crear({ items: [{ productoId: muffin, cantidad: 1 }] });

    expect(resultado.errors).toBeUndefined();
    expect(resultado.data?.crearPedido).toMatchObject({ estado: 'PENDIENTE', mesa: null });
  });

  it('CA-4: guarda el pedido y sus renglones con el precio del momento', async () => {
    const resultado = await crear({
      items: [
        { productoId: expreso, cantidad: 1 },
        { productoId: muffin, cantidad: 2 },
      ],
    });
    const id = Number(resultado.data?.crearPedido.id);

    const pedido = await db.query<{ estado: string }>('SELECT estado FROM pedidos WHERE id = $1', [
      id,
    ]);
    const renglones = await db.query<{ precio_unitario: string | number }>(
      'SELECT precio_unitario FROM pedido_items WHERE pedido_id = $1 ORDER BY id',
      [id]
    );

    expect(pedido.rows).toEqual([{ estado: 'abierto' }]);
    expect(renglones.rows.map((r) => Number(r.precio_unitario))).toEqual([PRECIO_EXPRESO, 2500]);
  });

  it('CA-5: sin ítems no se crea ningún pedido', async () => {
    await esperarRechazo({ items: [] });
  });

  it('CA-6: con 21 ítems no se crea y con 20 sí', async () => {
    const renglones = (total: number) =>
      Array.from({ length: total }, () => ({ productoId: muffin, cantidad: 1 }));

    await esperarRechazo({ items: renglones(21) });

    const aceptado = await crear({ items: renglones(20) });
    expect(aceptado.data?.crearPedido.estado).toBe('PENDIENTE');
  });

  it.each([
    ['CA-7', 0],
    ['CA-8', -3],
    ['CA-9', 21],
  ])('%s: rechaza la cantidad %i', async (_ca, cantidad) => {
    await esperarRechazo(
      { items: [{ productoId: expreso, cantidad }] },
      'La cantidad debe estar entre 1 y 20'
    );
  });

  it('CA-9: acepta la cantidad máxima de 20', async () => {
    const resultado = await crear({ items: [{ productoId: expreso, cantidad: 20 }] });

    expect(resultado.data?.crearPedido.total).toBe(PRECIO_EXPRESO * 20);
  });

  it.each([[1.5], ['2']])('CA-10: rechaza la cantidad %o por tipo inválido', async (cantidad) => {
    await esperarRechazo({ items: [{ productoId: expreso, cantidad }] });
  });

  it('CA-11: rechaza una mesa inexistente', async () => {
    await esperarRechazo(
      { mesaId: 99, items: [{ productoId: expreso, cantidad: 1 }] },
      'La mesa indicada no existe'
    );
  });

  it('CA-12: rechaza un producto inexistente', async () => {
    await esperarRechazo(
      { items: [{ productoId: '999999', cantidad: 1 }] },
      'Uno de los productos del pedido no existe'
    );
  });

  it('CA-13: rechaza un id no numérico sin error interno', async () => {
    await esperarRechazo({ items: [{ productoId: 'abc', cantidad: 1 }] });
  });

  it('CA-14: un renglón inválido no deja un pedido a medias', async () => {
    await esperarRechazo({
      items: [
        { productoId: expreso, cantidad: 1 },
        { productoId: '999999', cantidad: 1 },
      ],
    });
  });
});
