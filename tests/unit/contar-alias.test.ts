import { describe, it, expect } from 'vitest';
import { Kind, parse, type FragmentDefinitionNode, type OperationDefinitionNode } from 'graphql';

import { contarAlias } from '../../src/graphql/seguridad';

/**
 * F3 · Falla 26: conteo de alias, sin servidor (CA-10 a CA-12).
 * Spec: openspec/changes/f3-falla-26
 *
 * Cada documento se arma con parse() de graphql-js: se cuenta la primera
 * operación, con el mapa de los fragmentos que define el documento.
 */

/** Parsea el documento y cuenta los alias de su operación. */
function contar(documento: string): number {
  const { definitions } = parse(documento);
  const operacion = definitions.find(
    (definicion): definicion is OperationDefinitionNode => definicion.kind === Kind.OPERATION_DEFINITION
  );
  if (!operacion) throw new Error('El documento no tiene una operación');
  const fragmentos = new Map<string, FragmentDefinitionNode>();
  for (const definicion of definitions) {
    if (definicion.kind === Kind.FRAGMENT_DEFINITION) fragmentos.set(definicion.name.value, definicion);
  }
  return contarAlias(operacion, fragmentos);
}

describe('F3 · Falla 26: conteo de alias', () => {
  it('CA-10: una operación sin alias cuenta cero', () => {
    expect(contar('query Menu { productos { id nombre precio } }')).toBe(0);
  });

  it('CA-11: cuenta alias en todos los niveles', () => {
    expect(contar('query A { p: producto(id: "1") { n: nombre precio } q: producto(id: "2") { id } }')).toBe(3);
  });

  it('CA-12: un fragmento usado dos veces cuenta dos veces', () => {
    const documento = `
      query A { p: producto(id: "1") { ...Datos } q: producto(id: "2") { ...Datos } }
      fragment Datos on Producto { n: nombre v: precio }
    `;

    expect(contar(documento)).toBe(6);
  });
});
