import { describe, it, expect, beforeAll, afterAll } from 'vitest';

import { ejecutar } from '../helpers/graphql';
import { prepararBase, cerrarBase } from '../helpers/base';

/**
 * F3 · Reglas de negocio del TP4 que solo cubrían los tests de REST.
 * Spec: openspec/changes/f3-limpieza-rest (CA-5 a CA-7).
 */

beforeAll(prepararBase);
afterAll(cerrarBase);

interface ProductoRespuesta {
  id: string;
  nombre: string;
  precio: number;
}

const MENU = 'query Menu { productos { id nombre precio } }';
const PASTELERIA = 'query Pasteleria { productos(filtro: { tipo: PASTELERIA }) { nombre } }';
const RESUMEN = 'query Resumen { resumenVentas { facturado pedidos } }';
const CREAR_PEDIDO = `
  mutation CrearPedido($input: NuevoPedidoInput!) {
    crearPedido(input: $input) { estado total }
  }
`;

/** Precios de la consigna: gramos × precio por gramo + precio base. */
const PRECIOS_DE_LA_CONSIGNA = {
  'Espresso Pocillo Brasil': 5020,
  'Espresso Taza grande Etiopía': 11140,
  'Filtrado Pocillo Brasil': 4040,
  'Filtrado Taza grande Etiopía': 9200,
  'Muffin de chocolate': 2500,
  'Porción de torta selva negra': 4200,
};

async function menu(): Promise<ProductoRespuesta[]> {
  const r = await ejecutar<{ productos: ProductoRespuesta[] }>(MENU);
  expect(r.errors).toBeUndefined();
  return r.data?.productos ?? [];
}

async function resumen(): Promise<{ facturado: number; pedidos: number }> {
  const r = await ejecutar<{ resumenVentas: { facturado: number; pedidos: number } }>(RESUMEN, {}, { como: 'admin' });
  if (!r.data) throw new Error('No se pudo leer resumenVentas');
  return r.data.resumenVentas;
}

describe('F3 · Reglas del TP4 por GraphQL', () => {
  it('CA-5: el menú publica los precios de la consigna', async () => {
    const precios = Object.fromEntries((await menu()).map((p) => [p.nombre, p.precio]));

    expect(precios).toMatchObject(PRECIOS_DE_LA_CONSIGNA);
  });

  it('CA-6: el filtro PASTELERIA devuelve exactamente el muffin y la torta', async () => {
    const r = await ejecutar<{ productos: { nombre: string }[] }>(PASTELERIA);

    expect(r.errors).toBeUndefined();
    expect(r.data?.productos.map((p) => p.nombre).sort()).toEqual([
      'Muffin de chocolate',
      'Porción de torta selva negra',
    ]);
  });

  it('CA-7: un pedido nuevo suma a la facturación aunque siga PENDIENTE', async () => {
    const espresso = (await menu()).find((p) => p.nombre === 'Espresso Pocillo Brasil');
    if (!espresso) throw new Error('Falta el Espresso Pocillo Brasil');
    const antes = await resumen();

    const creado = await ejecutar<{ crearPedido: { estado: string; total: number } }>(CREAR_PEDIDO, {
      input: { items: [{ productoId: espresso.id, cantidad: 2 }] },
    });
    const despues = await resumen();

    expect(creado.data?.crearPedido).toMatchObject({ estado: 'PENDIENTE', total: 10040 });
    expect(despues.facturado - antes.facturado).toBe(10040);
    expect(despues.pedidos - antes.pedidos).toBe(1);
  });
});
