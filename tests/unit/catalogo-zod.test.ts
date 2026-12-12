import { describe, it, expect } from 'vitest';
import type { GraphQLError } from 'graphql';

import { validar } from '../../src/graphql/validar';
import { esquemaIdProducto, esquemaProductos } from '../../src/graphql/validaciones/catalogo';

/**
 * F2 · Catálogo: validación de la entrada con Zod.
 * Spec: openspec/changes/f2-catalogo (CA-9 a CA-12 y CA-16).
 */

/** Ejecuta la función y devuelve el error que lanza (falla si no lanza). */
function errorDe(fn: () => unknown): GraphQLError {
  try {
    fn();
  } catch (error) {
    return error as GraphQLError;
  }
  throw new Error('Se esperaba un error y no se lanzó ninguno');
}

describe('F2 · Catálogo: validación de la entrada', () => {
  it('CA-9: limite 0 y limite 51 se rechazan con BAD_USER_INPUT', () => {
    for (const limite of [0, 51]) {
      const error = errorDe(() => validar(esquemaProductos, { limite }));

      expect(error.extensions.code).toBe('BAD_USER_INPUT');
      expect(error.message).toBe('El límite debe estar entre 1 y 50.');
    }
  });

  it('CA-9: sin limite se usa el máximo, 50', () => {
    expect(validar(esquemaProductos, {}).limite).toBe(50);
  });

  it('CA-10: un origen fuera de la lista blanca se rechaza', () => {
    const error = errorDe(() => validar(esquemaProductos, { filtro: { origen: 'Marte' } }));

    expect(error.extensions.code).toBe('BAD_USER_INPUT');
    expect(error.message).toBe('El origen debe ser Brasil, Colombia o Etiopía.');
  });

  it('CA-11: un texto de 61 caracteres se rechaza', () => {
    const error = errorDe(() => validar(esquemaProductos, { filtro: { texto: 'a'.repeat(61) } }));

    expect(error.extensions.code).toBe('BAD_USER_INPUT');
    expect(error.message).toBe('La búsqueda puede tener hasta 60 caracteres.');
  });

  it('CA-12: un precio máximo negativo se rechaza', () => {
    const error = errorDe(() => validar(esquemaProductos, { filtro: { precioMax: -1 } }));

    expect(error.extensions.code).toBe('BAD_USER_INPUT');
    expect(error.message).toBe('El precio máximo no puede ser negativo.');
  });

  it('CA-16: un id que no es un entero positivo se rechaza', () => {
    for (const id of ['abc', '0', '-1', '1.5', '']) {
      const error = errorDe(() => validar(esquemaIdProducto, { id }));

      expect(error.extensions.code).toBe('BAD_USER_INPUT');
      expect(error.message).toBe('Id de producto inválido.');
    }
  });
});
