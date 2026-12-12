import { describe, it, expect } from 'vitest';
import type { GraphQLError } from 'graphql';

import { validar } from '../../src/graphql/validar';
import { esquemaCambiarRol, esquemaReporte } from '../../src/graphql/validaciones/admin';

/**
 * F2 · Administración: validación de la entrada con Zod.
 * Spec: openspec/changes/f2-admin (CA-7, CA-11 y CA-12).
 */

function errorDe(fn: () => unknown): GraphQLError {
  try {
    fn();
  } catch (error) {
    return error as GraphQLError;
  }
  throw new Error('Se esperaba un error y no se lanzó ninguno');
}

describe('F2 · Administración: validación de la entrada', () => {
  it('CA-7: un id de usuario que no es un entero positivo se rechaza', () => {
    for (const usuarioId of ['abc', '0', '-3', '1.5']) {
      const error = errorDe(() => validar(esquemaCambiarRol, { usuarioId, rol: 'mozo' }));

      expect(error.extensions.code).toBe('BAD_USER_INPUT');
      expect(error.message).toBe('Id de usuario inválido.');
    }
  });

  it('CA-11: una fecha inválida se rechaza sin reflejar el valor', () => {
    const inyeccion = "x' UNION SELECT username FROM usuarios --";
    for (const desde of ['2026-13-01', '2026-02-30', '12/12/2026', inyeccion]) {
      const error = errorDe(() => validar(esquemaReporte, { desde }));

      expect(error.extensions.code).toBe('BAD_USER_INPUT');
      expect(error.message).toBe('Las fechas deben tener el formato AAAA-MM-DD.');
      expect(error.message).not.toContain('UNION');
    }
  });

  it('CA-11: fechas válidas se convierten en límites que incluyen el día hasta completo', () => {
    const rango = validar(esquemaReporte, { desde: '2026-12-11', hasta: '2026-12-12' });

    expect(rango.desde?.toISOString()).toBe('2026-12-11T00:00:00.000Z');
    expect(rango.hasta?.toISOString()).toBe('2026-12-13T00:00:00.000Z');
  });

  it('CA-12: desde posterior a hasta se rechaza', () => {
    const error = errorDe(() => validar(esquemaReporte, { desde: '2026-12-12', hasta: '2026-12-01' }));

    expect(error.extensions.code).toBe('BAD_USER_INPUT');
    expect(error.message).toBe('La fecha desde no puede ser posterior a hasta.');
  });
});
