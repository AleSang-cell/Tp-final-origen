import { describe, it, expect } from 'vitest';
import { buildSchema, parse } from 'graphql';

import { calcularCosto } from '../../src/graphql/seguridad';
import { leerEsquema } from '../../src/graphql/servidor';

/**
 * F3 · Falla 28: cálculo del costo, sin servidor (CA-1 a CA-7).
 * Spec: openspec/changes/f3-falla-28
 *
 * Cada costo esperado se puede calcular a mano con el modelo de la spec:
 * escalar 1; objeto 1 + su selección; lista n × (1 + su selección).
 */

const schema = buildSchema(leerEsquema());

/** Costo de la única operación del documento, sobre el esquema real. */
function costo(documento: string, variables: Record<string, unknown> = {}): number {
  return calcularCosto({ schema, document: parse(documento), variables });
}

describe('F3 · Falla 28: el costo suma cada campo', () => {
  it('CA-1: un objeto suma sus campos', () => {
    expect(costo('query S { pedido(id: "1") { id mesa { numero } } }')).toBe(4);
  });

  it('CA-2: la introspección no cuesta', () => {
    expect(costo('query I { __schema { types { name fields { name } } } }')).toBe(0);
  });

  it('CA-3: los fragmentos cuentan donde se usan', () => {
    const campos = 'id estado creadoEn mesa { numero } items { cantidad producto { nombre } }';
    const conFragmento = `
      query A { a: pedidos { ...P } b: pedidos { ...P } c: pedidos { ...P } d: pedidos { ...P } }
      fragment P on Pedido { ${campos} }
    `;
    const sinFragmento = `
      query A { a: pedidos { ${campos} } b: pedidos { ${campos} } c: pedidos { ${campos} } d: pedidos { ${campos} } }
    `;

    expect(costo(conFragmento)).toBe(17200);
    expect(costo(sinFragmento)).toBe(17200);
  });
});

describe('F3 · Falla 28: las listas multiplican por su tamaño posible', () => {
  it('CA-4: una lista sin limite cuenta 50', () => {
    expect(costo('query M { productos { id nombre } }')).toBe(150);
  });

  it('CA-5: el limite baja el costo, también desde las variables', () => {
    expect(costo('query M($l: Int) { productos(limite: $l) { id nombre } }', { l: 5 })).toBe(15);
  });

  it('CA-6: un limite fuera de rango cuenta 50', () => {
    expect(costo('query M { productos(limite: 1000000) { id nombre } }')).toBe(150);
  });

  it('CA-7: los ítems de un pedido cuentan 20', () => {
    expect(costo('query S { pedido(id: "1") { items { cantidad } } }')).toBe(41);
  });
});
