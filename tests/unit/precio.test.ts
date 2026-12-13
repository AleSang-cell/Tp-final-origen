import { describe, it, expect } from 'vitest';

import { CATALOGO, calcularPrecio } from '../../src/catalogo';
import { resolversProducto } from '../../src/graphql/resolvers/producto.resolvers';
import type { DatosProducto } from '../../src/tipos';

/**
 * F2 · Precio del dominio: calcularPrecio() y el field resolver Producto.precio.
 * Spec: openspec/changes/f2-precio (CA-1, CA-2, CA-3, CA-5 y CA-6).
 *
 * El resolver se prueba con filas armadas acá, sin el campo `precio` que agrega
 * catalogo.service (como las que traen los loaders de pedidos): así se ve que
 * el precio sale de la regla de dominio y no de un valor que traiga la fila.
 */

type Fila = DatosProducto & { precio?: number };

/** Copia de la fila del catálogo de la consigna, sin precio calculado. */
function filaDe(nombre: string): Fila {
  const fila = CATALOGO.find((p) => p.nombre === nombre);
  if (!fila) throw new Error(`No existe el producto "${nombre}" en el catálogo`);
  return { ...fila };
}

/** Llama al resolver Producto.precio como lo haría Apollo, con la fila como padre. */
function precioDelResolver(fila: Fila): unknown {
  const resolver = resolversProducto.Producto?.precio;
  if (typeof resolver !== 'function') {
    throw new Error('Falta el resolver Producto.precio');
  }
  return resolver(fila, {}, {}, {});
}

describe('F2 · Precio del dominio', () => {
  it('CA-1: el Espresso Mediano Colombia vale 7360', () => {
    const fila = filaDe('Espresso Mediano Colombia');

    expect(calcularPrecio(fila)).toBe(7360);
    expect(precioDelResolver(fila)).toBe(7360);
  });

  it('CA-2: el Filtrado Taza grande Etiopía vale 9200', () => {
    const fila = filaDe('Filtrado Taza grande Etiopía');

    expect(calcularPrecio(fila)).toBe(9200);
    expect(precioDelResolver(fila)).toBe(9200);
  });

  it('CA-3: el muffin vale 2500 y la torta selva negra 4200', () => {
    const muffin = filaDe('Muffin de chocolate');
    const torta = filaDe('Porción de torta selva negra');

    expect(calcularPrecio(muffin)).toBe(2500);
    expect(calcularPrecio(torta)).toBe(4200);
    expect(precioDelResolver(muffin)).toBe(2500);
    expect(precioDelResolver(torta)).toBe(4200);
  });

  it('CA-5: con NUMERIC como texto el precio es el número entero 2500', () => {
    const fila: Fila = { ...filaDe('Muffin de chocolate'), precio_base: '2500.00', precio_por_gramo: '0.00' };

    const precio = precioDelResolver(fila);

    expect(calcularPrecio(fila)).toBe(2500);
    expect(precio).toBe(2500);
    expect(Number.isInteger(precio)).toBe(true);
  });

  it('CA-6: el resolver calcula con las columnas de la fila, no con un precio viejo', () => {
    const fila: Fila = { ...filaDe('Muffin de chocolate'), precio_base: 3000, precio: 2500 };

    expect(precioDelResolver(fila)).toBe(3000);
  });
});
