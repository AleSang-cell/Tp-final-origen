/**
 * Sin N+1 (spec f1-sin-n-mas-1): se cuentan las consultas SQL.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import * as db from '../../src/db';
import { cerrarBase, prepararBase } from '../helpers/base';
import { contextoDePrueba, ejecutar } from '../helpers/graphql';

const CON_DETALLE = `
  query Cola {
    pedidos { id mesa { numero } items { cantidad producto { nombre } } }
  }
`;

interface Cola {
  pedidos: {
    id: string;
    mesa: { numero: number; pedidos?: { id: string }[] } | null;
    items?: { cantidad: number; producto: { nombre: string } }[];
  }[];
}

let productos: string[];

async function crearPedidos(cantidad: number): Promise<void> {
  for (let i = 0; i < cantidad; i += 1) {
    const resultado = await ejecutar(
      `mutation CrearPedido($input: NuevoPedidoInput!) {
        crearPedido(input: $input) { id }
      }`,
      {
        input: {
          mesaId: (i % 12) + 1,
          items: [
            { productoId: productos[i % productos.length], cantidad: 1 },
            { productoId: productos[(i + 1) % productos.length], cantidad: 2 },
          ],
        },
      }
    );
    if (resultado.errors) throw new Error('No se pudo crear el pedido de prueba');
  }
}

/** Ejecuta como barista y cuenta solo las consultas de la operación. */
async function contarConsultas(operacion: string) {
  const contexto = await contextoDePrueba('barista');
  db.contadorConsultas.reiniciar();
  const resultado = await ejecutar<Cola>(operacion, {}, { contexto });
  return { resultado, consultas: db.contadorConsultas.valor() };
}

beforeAll(async () => {
  await prepararBase();
  const { rows } = await db.query<{ id: number }>('SELECT id FROM productos ORDER BY id LIMIT 5');
  productos = rows.map((p) => String(p.id));
});

beforeEach(async () => {
  await db.query('DELETE FROM pedido_items');
  await db.query('DELETE FROM pedidos');
});

afterAll(cerrarBase);

describe('pedidos sin N+1', () => {
  it('CA-1: veinte pedidos con su detalle usan 4 consultas o menos', async () => {
    await crearPedidos(20);

    const { resultado, consultas } = await contarConsultas(CON_DETALLE);

    expect(resultado.errors).toBeUndefined();
    expect(resultado.data?.pedidos).toHaveLength(20);
    expect(resultado.data?.pedidos.every((p) => p.mesa && p.items?.length === 2)).toBe(true);
    expect(consultas).toBeLessThanOrEqual(4);
  });

  it('CA-2: la cantidad de consultas no crece con los pedidos', async () => {
    await crearPedidos(5);
    const conCinco = await contarConsultas(CON_DETALLE);
    await crearPedidos(15);
    const conVeinte = await contarConsultas(CON_DETALLE);

    expect(conVeinte.resultado.data?.pedidos).toHaveLength(20);
    expect(conVeinte.consultas).toBe(conCinco.consultas);
  });

  it('CA-3: los pedidos de las mesas agregan una sola consulta', async () => {
    await crearPedidos(20);

    const sinRelacion = await contarConsultas('query Cola { pedidos { id mesa { numero } } }');
    const conRelacion = await contarConsultas(
      'query Cola { pedidos { id mesa { numero pedidos { id } } } }'
    );

    expect(conRelacion.resultado.errors).toBeUndefined();
    expect(conRelacion.consultas).toBe(sinRelacion.consultas + 1);
  });
});
