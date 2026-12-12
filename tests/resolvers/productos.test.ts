import { describe, it, expect, beforeAll, afterAll } from 'vitest';

import * as db from '../../src/db';
import { NOTAS_ORIGEN } from '../../src/catalogo';
import { ejecutar } from '../helpers/graphql';
import { prepararBase, restaurarBase, cerrarBase } from '../helpers/base';

/**
 * F2 · Catálogo con filtros: Query.productos, Query.producto y campos de Producto.
 * Spec: openspec/changes/f2-catalogo (CA-1 a CA-8, CA-13 a CA-15, CA-17 y CA-18).
 */

beforeAll(prepararBase);
afterAll(cerrarBase);

interface ProductoRespuesta {
  id: string;
  nombre: string;
  tipo: string;
  tamanio: string | null;
  gramosCafe: number | null;
  precio: number;
  variedad: { nombre: string; descripcion: string } | null;
}

const MENU = `
  query Menu($filtro: FiltroProductos, $limite: Int) {
    productos(filtro: $filtro, limite: $limite) {
      id nombre tipo tamanio gramosCafe precio
      variedad { nombre descripcion }
    }
  }
`;

const PRODUCTO = `
  query Producto($id: ID!) {
    producto(id: $id) {
      id nombre tipo tamanio gramosCafe
      variedad { nombre descripcion }
    }
  }
`;

async function menu(variables: Record<string, unknown> = {}) {
  return ejecutar<{ productos: ProductoRespuesta[] }>(MENU, variables);
}

async function idDe(nombre: string): Promise<string> {
  const { rows } = await db.query<{ id: number }>('SELECT id FROM productos WHERE nombre = $1', [nombre]);
  if (!rows[0]) throw new Error(`No existe el producto "${nombre}"`);
  return String(rows[0].id);
}

async function darDeBaja(nombre: string): Promise<void> {
  await db.query('UPDATE productos SET activo = false WHERE nombre = $1', [nombre]);
}

describe('F2 · Catálogo con filtros: Query.productos', () => {
  it('CA-1: sin filtros devuelve los 20 productos activos de la carga inicial', async () => {
    const r = await menu();

    expect(r.errors).toBeUndefined();
    expect(r.data?.productos).toHaveLength(20);
  });

  it('CA-2: el filtro por tipo devuelve solo los 9 expresos', async () => {
    const r = await menu({ filtro: { tipo: 'EXPRESO' } });

    expect(r.data?.productos).toHaveLength(9);
    expect(r.data?.productos.every((p) => p.tipo === 'EXPRESO')).toBe(true);
  });

  it('CA-3: el filtro por origen devuelve solo los 6 de Colombia', async () => {
    const r = await menu({ filtro: { origen: 'Colombia' } });

    expect(r.data?.productos).toHaveLength(6);
    expect(r.data?.productos.every((p) => p.variedad?.nombre === 'Colombia')).toBe(true);
  });

  it('CA-4: el filtro por texto no distingue mayúsculas', async () => {
    const r = await menu({ filtro: { texto: 'muffin' } });

    expect(r.data?.productos.map((p) => p.nombre)).toEqual(['Muffin de chocolate']);
  });

  it('CA-5: el filtro por precio máximo deja solo productos de hasta ese precio', async () => {
    const r = await menu({ filtro: { precioMax: 5000 } });

    expect(r.data?.productos.length).toBeGreaterThan(0);
    expect(r.data?.productos.every((p) => p.precio <= 5000)).toBe(true);
  });

  it('CA-6: los filtros se combinan (filtrados de Etiopía)', async () => {
    const r = await menu({ filtro: { tipo: 'FILTRADO', origen: 'Etiopía' } });

    expect(r.data?.productos).toHaveLength(3);
    expect(r.data?.productos.every((p) => p.tipo === 'FILTRADO' && p.variedad?.nombre === 'Etiopía')).toBe(true);
  });

  it('CA-7: un producto dado de baja no aparece en el catálogo', async () => {
    try {
      await darDeBaja('Muffin de chocolate');

      const r = await menu();

      expect(r.data?.productos.map((p) => p.nombre)).not.toContain('Muffin de chocolate');
    } finally {
      await restaurarBase();
    }
  });

  it('CA-8: limite devuelve los primeros productos del orden del menú', async () => {
    const completo = await menu();
    const r = await menu({ limite: 5 });

    expect(r.data?.productos).toHaveLength(5);
    expect(r.data?.productos.map((p) => p.id)).toEqual(completo.data?.productos.slice(0, 5).map((p) => p.id));
  });
});

describe('F2 · Catálogo con filtros: Query.producto', () => {
  it('CA-13: devuelve un producto existente', async () => {
    const id = await idDe('Espresso Mediano Colombia');

    const r = await ejecutar<{ producto: ProductoRespuesta | null }>(PRODUCTO, { id });

    expect(r.errors).toBeUndefined();
    expect(r.data?.producto?.nombre).toBe('Espresso Mediano Colombia');
  });

  it('CA-14: un id inexistente devuelve null sin errores', async () => {
    const r = await ejecutar<{ producto: ProductoRespuesta | null }>(PRODUCTO, { id: '999999' });

    expect(r.errors).toBeUndefined();
    expect(r.data?.producto).toBeNull();
  });

  it('CA-15: un producto dado de baja devuelve null', async () => {
    try {
      const id = await idDe('Muffin de chocolate');
      await darDeBaja('Muffin de chocolate');

      const r = await ejecutar<{ producto: ProductoRespuesta | null }>(PRODUCTO, { id });

      expect(r.errors).toBeUndefined();
      expect(r.data?.producto).toBeNull();
    } finally {
      await restaurarBase();
    }
  });
});

describe('F2 · Catálogo con filtros: campos de Producto', () => {
  it('CA-17: un café publica tipo, tamanio, gramosCafe y variedad con su descripción', async () => {
    const id = await idDe('Espresso Mediano Colombia');

    const r = await ejecutar<{ producto: ProductoRespuesta | null }>(PRODUCTO, { id });

    expect(r.data?.producto).toMatchObject({
      tipo: 'EXPRESO',
      tamanio: 'Mediano',
      gramosCafe: 27,
      variedad: { nombre: 'Colombia', descripcion: NOTAS_ORIGEN.Colombia },
    });
  });

  it('CA-18: la pastelería no tiene tamanio, gramosCafe ni variedad', async () => {
    const id = await idDe('Muffin de chocolate');

    const r = await ejecutar<{ producto: ProductoRespuesta | null }>(PRODUCTO, { id });

    expect(r.data?.producto).toMatchObject({ tamanio: null, gramosCafe: null, variedad: null });
  });
});
