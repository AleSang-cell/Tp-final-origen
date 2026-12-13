import { describe, it, expect, beforeAll, afterAll } from 'vitest';

import * as db from '../../src/db';
import { ejecutar } from '../helpers/graphql';
import { prepararBase, cerrarBase } from '../helpers/base';

/**
 * F2 · Precio del dominio a través de la API: Query.productos y Query.producto.
 * Spec: openspec/changes/f2-precio (CA-1, CA-4 y CA-6).
 */

beforeAll(prepararBase);
afterAll(cerrarBase);

interface ProductoPrecio {
  id: string;
  nombre: string;
  precio: number;
}

const MENU = `
  query Menu {
    productos { id nombre precio }
  }
`;

const PRODUCTO = `
  query Producto($id: ID!) {
    producto(id: $id) { id nombre precio }
  }
`;

async function delMenu(nombre: string): Promise<ProductoPrecio> {
  const r = await ejecutar<{ productos: ProductoPrecio[] }>(MENU);
  expect(r.errors).toBeUndefined();
  const producto = r.data?.productos.find((p) => p.nombre === nombre);
  if (!producto) throw new Error(`"${nombre}" no está en el menú`);
  return producto;
}

async function porId(id: string): Promise<ProductoPrecio | null | undefined> {
  const r = await ejecutar<{ producto: ProductoPrecio | null }>(PRODUCTO, { id });
  expect(r.errors).toBeUndefined();
  return r.data?.producto;
}

describe('F2 · Precio del dominio en la API', () => {
  it('CA-1: el menú muestra el Espresso Mediano Colombia a 7360', async () => {
    const espresso = await delMenu('Espresso Mediano Colombia');

    expect(espresso.precio).toBe(7360);
  });

  it('CA-4: productos y producto(id) traen el mismo precio', async () => {
    const delCatalogo = await delMenu('Espresso Mediano Colombia');
    const solo = await porId(delCatalogo.id);

    expect(solo?.precio).toBe(delCatalogo.precio);
    expect(solo?.precio).toBe(7360);
  });

  it('CA-6: si cambia el precio_base del muffin en la base, el precio lo sigue', async () => {
    await db.query("UPDATE productos SET precio_base = 3000 WHERE nombre = 'Muffin de chocolate'");
    try {
      const muffin = await delMenu('Muffin de chocolate');
      const solo = await porId(muffin.id);

      expect(muffin.precio).toBe(3000);
      expect(solo?.precio).toBe(3000);
    } finally {
      await db.query("UPDATE productos SET precio_base = 2500 WHERE nombre = 'Muffin de chocolate'");
    }
  });
});
