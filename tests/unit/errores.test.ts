import { describe, it, expect } from 'vitest';
import { GraphQLError } from 'graphql';

import {
  errorEntrada,
  noEncontrado,
  noAutenticado,
  prohibido,
  demasiadosIntentos,
} from '../../src/graphql/errores';

/**
 * F0.B · Contrato GraphQL: errores con extensions.code (CA-10 a CA-14).
 * Spec: openspec/changes/f0b-contrato-graphql
 */

describe('F0.B · Errores con extensions.code', () => {
  it('CA-10: errorEntrada conserva el mensaje y usa BAD_USER_INPUT', () => {
    const error = errorEntrada('La cantidad debe estar entre 1 y 20');

    expect(error).toBeInstanceOf(GraphQLError);
    expect(error.message).toBe('La cantidad debe estar entre 1 y 20');
    expect(error.extensions.code).toBe('BAD_USER_INPUT');
  });

  it('CA-11: noEncontrado conserva el mensaje y usa NOT_FOUND', () => {
    const error = noEncontrado('El pedido no existe.');

    expect(error).toBeInstanceOf(GraphQLError);
    expect(error.message).toBe('El pedido no existe.');
    expect(error.extensions.code).toBe('NOT_FOUND');
  });

  it('CA-12: noAutenticado sin mensaje usa el mensaje por defecto y UNAUTHENTICATED', () => {
    const error = noAutenticado();

    expect(error).toBeInstanceOf(GraphQLError);
    expect(error.message).toBe('Necesitás iniciar sesión.');
    expect(error.extensions.code).toBe('UNAUTHENTICATED');
  });

  it('CA-13: prohibido sin mensaje usa el mensaje por defecto y FORBIDDEN', () => {
    const error = prohibido();

    expect(error).toBeInstanceOf(GraphQLError);
    expect(error.message).toBe('No tenés permisos para esta operación.');
    expect(error.extensions.code).toBe('FORBIDDEN');
  });

  it('CA-14: demasiadosIntentos sin mensaje usa el mensaje por defecto y TOO_MANY_REQUESTS', () => {
    const error = demasiadosIntentos();

    expect(error).toBeInstanceOf(GraphQLError);
    expect(error.message).toBe('Demasiados intentos. Probá de nuevo más tarde.');
    expect(error.extensions.code).toBe('TOO_MANY_REQUESTS');
  });
});
