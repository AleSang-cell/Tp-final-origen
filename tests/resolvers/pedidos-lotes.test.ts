/**
 * Resultados por clave y caché por petición (spec f1-sin-n-mas-1).
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import * as db from '../../src/db';
import { cerrarBase, prepararBase } from '../helpers/base';
import { ejecutar } from '../helpers/graphql';

interface Cola {
  pedidos: {
    id: string;
    estado: string;
    mesa: { numero: number; pedidos?: { id: string }[] } | null;
    items: { producto: { nombre: string } }[];
  }[];
}

const COLA = 'query Cola { pedidos { id estado mesa { numero } items { producto { nombre } } } }';

let expreso: string;
let muffin: string;

async function idDeProducto(nombre: string): Promise<string> {
  const { rows } = await db.query<{ id: number }>('SELECT id FROM productos WHERE nombre = $1', [
    nombre,
  ]);
  return String(rows[0].id);
}

async function crearPedido(productoId: string, mesaId?: number): Promise<string> {
  const resultado = await ejecutar<{ crearPedido: { id: string } }>(
    `mutation CrearPedido($input: NuevoPedidoInput!) {
      crearPedido(input: $input) { id }
    }`,
    { input: { mesaId, items: [{ productoId, cantidad: 1 }] } }
  );
  if (!resultado.data) throw new Error('No se pudo crear el pedido de prueba');
  return resultado.data.crearPedido.id;
}

const cola = (operacion = COLA) => ejecutar<Cola>(operacion, {}, { como: 'barista' });

beforeAll(async () => {
  await prepararBase();
  expreso = await idDeProducto('Espresso Mediano Colombia');
  muffin = await idDeProducto('Muffin de chocolate');
});

beforeEach(async () => {
  await db.query('DELETE FROM pedido_items');
  await db.query('DELETE FROM pedidos');
});

afterAll(cerrarBase);

describe('loaders de pedidos', () => {
  it('CA-4: cada pedido recibe sus propios ítems y su mesa', async () => {
    await crearPedido(expreso, 4);
    await crearPedido(muffin, 5);

    const resultado = await cola();

    expect(resultado.data?.pedidos.map((p) => [p.mesa?.numero, p.items[0].producto.nombre])).toEqual(
      [
        [4, 'Espresso Mediano Colombia'],
        [5, 'Muffin de chocolate'],
      ]
    );
  });

  it('CA-5: un pedido sin mesa no rompe el lote', async () => {
    await crearPedido(muffin);
    await crearPedido(muffin, 4);

    const resultado = await cola();

    expect(resultado.errors).toBeUndefined();
    expect(resultado.data?.pedidos.map((p) => p.mesa)).toEqual([null, { numero: 4 }]);
  });

  it('CA-6: el filtro por estado de la mesa se respeta', async () => {
    await crearPedido(muffin, 4);
    const listo = await crearPedido(muffin, 4);
    await db.query('UPDATE pedidos SET estado = $1 WHERE id = $2', ['listo', Number(listo)]);

    const resultado = await cola(
      'query Cola { pedidos { id mesa { numero pedidos(estado: LISTO) { id } } } }'
    );

    expect(resultado.errors).toBeUndefined();
    expect(resultado.data?.pedidos[0].mesa?.pedidos).toEqual([{ id: listo }]);
  });

  it('CA-7: un cambio se ve en la petición siguiente', async () => {
    const id = await crearPedido(muffin);
    await cola();
    await db.query('UPDATE pedidos SET estado = $1 WHERE id = $2', ['preparando', Number(id)]);

    const resultado = await cola();

    expect(resultado.data?.pedidos[0].estado).toBe('EN_PREPARACION');
  });
});
