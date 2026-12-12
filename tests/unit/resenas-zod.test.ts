import { describe, it, expect } from 'vitest';
import type { GraphQLError } from 'graphql';

import { validar } from '../../src/graphql/validar';
import { esquemaResena } from '../../src/graphql/validaciones/resenas';

/**
 * F2 · Reseñas: validación de la entrada con Zod.
 * Spec: openspec/changes/f2-resenas (CA-4, CA-5 y CA-6).
 */

function errorDe(fn: () => unknown): GraphQLError {
  try {
    fn();
  } catch (error) {
    return error as GraphQLError;
  }
  throw new Error('Se esperaba un error y no se lanzó ninguno');
}

describe('F2 · Reseñas: validación de la entrada', () => {
  it('CA-4: un texto vacío o solo con espacios se rechaza', () => {
    for (const texto of ['', '     ']) {
      const error = errorDe(() => validar(esquemaResena, { texto, puntaje: 5 }));

      expect(error.extensions.code).toBe('BAD_USER_INPUT');
      expect(error.message).toBe('La reseña debe tener entre 1 y 500 caracteres.');
    }
  });

  it('CA-4: el texto se recorta antes de guardarlo', () => {
    expect(validar(esquemaResena, { texto: '  Muy rico  ', puntaje: 4 })).toEqual({
      texto: 'Muy rico',
      puntaje: 4,
    });
  });

  it('CA-5: 500 caracteres se aceptan y 501 se rechazan', () => {
    expect(validar(esquemaResena, { texto: 'a'.repeat(500), puntaje: 3 }).texto).toHaveLength(500);

    const error = errorDe(() => validar(esquemaResena, { texto: 'a'.repeat(501), puntaje: 3 }));

    expect(error.extensions.code).toBe('BAD_USER_INPUT');
    expect(error.message).toBe('La reseña debe tener entre 1 y 500 caracteres.');
  });

  it('CA-6: un puntaje fuera de 1 a 5 se rechaza', () => {
    for (const puntaje of [0, 6]) {
      const error = errorDe(() => validar(esquemaResena, { texto: 'Rico', puntaje }));

      expect(error.extensions.code).toBe('BAD_USER_INPUT');
      expect(error.message).toBe('El puntaje debe ser un entero entre 1 y 5.');
    }
  });
});
