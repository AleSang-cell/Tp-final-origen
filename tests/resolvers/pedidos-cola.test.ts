/**
 * Cola de la barra: pedidos y cambiarEstadoPedido (spec f1-cola-barra).
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import * as db from '../../src/db';
import { cerrarBase, prepararBase } from '../helpers/base';
import { codigoDeError, ejecutar, type Como, type ResultadoGraphQL } from '../helpers/graphql';

interface PedidoEnCola {
  id: string;
  estado: string;
  mesa: { numero: number } | null;
  items: { cantidad: number; producto: { nombre: string } }[];
}

const CAMPOS = 'id estado mesa { numero } items { cantidad producto { nombre } }';

const COLA = `
  query Cola($mesaId: Int, $estado: EstadoPedido, $limite: Int) {
    pedidos(mesaId: $mesaId, estado: $estado, limite: $limite) { ${CAMPOS} }
  }
`;

const CAMBIAR_ESTADO = `
  mutation CambiarEstado($id: ID!, $estado: EstadoPedido!) {
    cambiarEstadoPedido(id: $id, estado: $estado) { id estado }
  }
`;

let muffin: string;

async function crearPedido(mesaId?: number): Promise<string> {
  const resultado = await ejecutar<{ crearPedido: { id: string } }>(
    `mutation CrearPedido($input: NuevoPedidoInput!) {
      crearPedido(input: $input) { id }
    }`,
    { input: { mesaId, items: [{ productoId: muffin, cantidad: 1 }] } }
  );
  if (!resultado.data) throw new Error('No se pudo crear el pedido de prueba');
  return resultado.data.crearPedido.id;
}

/** Crea un pedido y lo deja en un estado interno, sin pasar por la API. */
async function crearEn(estadoInterno: string, mesaId?: number): Promise<string> {
  const id = await crearPedido(mesaId);
  await db.query('UPDATE pedidos SET estado = $1 WHERE id = $2', [estadoInterno, Number(id)]);
  return id;
}

async function estadoInterno(id: string): Promise<string> {
  const { rows } = await db.query<{ estado: string }>('SELECT estado FROM pedidos WHERE id = $1', [
    Number(id),
  ]);
  return rows[0].estado;
}

function cola(
  variables: Record<string, unknown> = {},
  como: Como = 'barista'
): Promise<ResultadoGraphQL<{ pedidos: PedidoEnCola[] }>> {
  return ejecutar<{ pedidos: PedidoEnCola[] }>(COLA, variables, { como });
}

function cambiar(
  id: string,
  estado: string,
  como: Como = 'barista'
): Promise<ResultadoGraphQL<{ cambiarEstadoPedido: { id: string; estado: string } }>> {
  return ejecutar<{ cambiarEstadoPedido: { id: string; estado: string } }>(
    CAMBIAR_ESTADO,
    { id, estado },
    { como }
  );
}

const ids = (resultado: ResultadoGraphQL<{ pedidos: PedidoEnCola[] }>) =>
  resultado.data?.pedidos.map((p) => p.id);

/** La transición se rechaza y el pedido no cambia. */
async function esperarRechazo(id: string, estado: string): Promise<void> {
  const antes = await estadoInterno(id);

  const resultado = await cambiar(id, estado);

  expect(codigoDeError(resultado)).toBe('BAD_USER_INPUT');
  expect(await estadoInterno(id)).toBe(antes);
}

beforeAll(async () => {
  await prepararBase();
  const { rows } = await db.query<{ id: number }>('SELECT id FROM productos WHERE nombre = $1', [
    'Muffin de chocolate',
  ]);
  muffin = String(rows[0].id);
});

beforeEach(async () => {
  await db.query('DELETE FROM pedido_items');
  await db.query('DELETE FROM pedidos');
});

afterAll(cerrarBase);

describe('pedidos', () => {
  it('CA-1: filtra por estado', async () => {
    const pendiente = await crearPedido();
    await crearEn('listo');

    const resultado = await cola({ estado: 'PENDIENTE' });

    expect(ids(resultado)).toEqual([pendiente]);
  });

  it('CA-2: trae dos estados en una sola operación', async () => {
    const pendiente = await crearPedido(4);
    const preparando = await crearEn('preparando', 5);

    const resultado = await ejecutar<{
      pendientes: PedidoEnCola[];
      enPreparacion: PedidoEnCola[];
    }>(
      `query Barra {
        pendientes: pedidos(estado: PENDIENTE) { ${CAMPOS} }
        enPreparacion: pedidos(estado: EN_PREPARACION) { ${CAMPOS} }
      }`,
      {},
      { como: 'barista' }
    );

    expect(resultado.errors).toBeUndefined();
    expect(resultado.data?.pendientes).toEqual([
      {
        id: pendiente,
        estado: 'PENDIENTE',
        mesa: { numero: 4 },
        items: [{ cantidad: 1, producto: { nombre: 'Muffin de chocolate' } }],
      },
    ]);
    expect(resultado.data?.enPreparacion.map((p) => p.id)).toEqual([preparando]);
  });

  it('CA-3: filtra por mesa', async () => {
    const deLaCuatro = await crearPedido(4);
    await crearPedido(5);

    const resultado = await cola({ mesaId: 4 }, 'mozo');

    expect(ids(resultado)).toEqual([deLaCuatro]);
  });

  it('CA-4: salen en el orden en que se crearon', async () => {
    const creados = [await crearPedido(), await crearPedido(), await crearPedido()];

    const resultado = await cola();

    expect(ids(resultado)).toEqual(creados);
  });

  it.each<[string, Como, string]>([
    ['CA-5', 'anonimo', 'UNAUTHENTICATED'],
    ['CA-6', 'cliente', 'FORBIDDEN'],
  ])('%s: %s no puede ver la cola', async (_ca, como, codigo) => {
    await crearPedido();

    const resultado = await cola({}, como);

    expect(codigoDeError(resultado)).toBe(codigo);
    expect(resultado.data?.pedidos).toBeUndefined();
  });

  it.each<Como>(['mozo', 'admin'])('CA-7: %s puede ver la cola', async (como) => {
    const id = await crearPedido();

    const resultado = await cola({}, como);

    expect(ids(resultado)).toEqual([id]);
  });

  it('CA-8: rechaza un límite mayor a 50', async () => {
    const resultado = await cola({ limite: 51 });

    expect(codigoDeError(resultado)).toBe('BAD_USER_INPUT');
    expect(resultado.errors?.[0]?.message).toBe('El límite debe estar entre 1 y 50');
  });

  it('CA-9: rechaza un límite menor a 1', async () => {
    const resultado = await cola({ limite: 0 });

    expect(codigoDeError(resultado)).toBe('BAD_USER_INPUT');
  });

  it('CA-10: el límite deja los dos más antiguos', async () => {
    const creados: string[] = [];
    for (let i = 0; i < 5; i += 1) creados.push(await crearPedido());

    const resultado = await cola({ limite: 2 });

    expect(ids(resultado)).toEqual(creados.slice(0, 2));
  });
});

describe('cambiarEstadoPedido', () => {
  it('CA-11: avanza paso a paso hasta ENTREGADO', async () => {
    const id = await crearPedido();

    for (const estado of ['EN_PREPARACION', 'LISTO', 'ENTREGADO']) {
      const resultado = await cambiar(id, estado);
      expect(resultado.data?.cambiarEstadoPedido.estado).toBe(estado);
    }
    expect(await estadoInterno(id)).toBe('entregado');
  });

  it('CA-12: cancela solo desde PENDIENTE', async () => {
    const pendiente = await crearPedido();
    const preparando = await crearEn('preparando');

    const resultado = await cambiar(pendiente, 'CANCELADO');

    expect(resultado.data?.cambiarEstadoPedido.estado).toBe('CANCELADO');
    await esperarRechazo(preparando, 'CANCELADO');
  });

  it('CA-13: no permite saltar un paso', async () => {
    await esperarRechazo(await crearPedido(), 'LISTO');
  });

  it('CA-14: no permite retroceder ni repetir', async () => {
    const id = await crearEn('listo');

    await esperarRechazo(id, 'PENDIENTE');
    await esperarRechazo(id, 'LISTO');
  });

  it.each(['entregado', 'cancelado'])('CA-15: un pedido %s no se mueve', async (terminado) => {
    await esperarRechazo(await crearEn(terminado), 'EN_PREPARACION');
  });

  it.each<[string, Como, string]>([
    ['CA-16', 'mozo', 'FORBIDDEN'],
    ['CA-17', 'anonimo', 'UNAUTHENTICATED'],
    ['CA-17', 'cliente', 'FORBIDDEN'],
  ])('%s: %s no puede cambiar el estado', async (_ca, como, codigo) => {
    const id = await crearPedido();

    const resultado = await cambiar(id, 'EN_PREPARACION', como);

    expect(codigoDeError(resultado)).toBe(codigo);
    expect(await estadoInterno(id)).toBe('abierto');
  });

  it('CA-18: un admin puede cambiar el estado', async () => {
    const id = await crearPedido();

    const resultado = await cambiar(id, 'EN_PREPARACION', 'admin');

    expect(resultado.data?.cambiarEstadoPedido.estado).toBe('EN_PREPARACION');
  });

  it('CA-19: un pedido inexistente devuelve NOT_FOUND', async () => {
    const resultado = await cambiar('999999', 'EN_PREPARACION');

    expect(codigoDeError(resultado)).toBe('NOT_FOUND');
  });
});
