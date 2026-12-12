import { describe, it, expect } from 'vitest';
import { GraphQLError } from 'graphql';

import { requiereSesion, requiereRol } from '../../src/graphql/autorizacion';
import type { Rol, UsuarioSesion } from '../../src/tipos';

/**
 * F0.B · Contrato GraphQL: control de sesión y de rol (CA-15 a CA-19).
 * Spec: openspec/changes/f0b-contrato-graphql
 */

function usuario(rol: Rol): UsuarioSesion {
  return { id: 1, username: rol, rol, nombre: `Usuario ${rol}` };
}

/** Ejecuta fn y devuelve el error que lanza; falla si no lanza nada. */
function errorDe(fn: () => unknown): GraphQLError {
  try {
    fn();
  } catch (error) {
    if (error instanceof GraphQLError) return error;
    throw error;
  }
  throw new Error('Se esperaba un error y no se lanzó ninguno');
}

describe('F0.B · requiereSesion', () => {
  it('CA-15: sin usuario lanza UNAUTHENTICATED', () => {
    const error = errorDe(() => requiereSesion({ usuario: null }));

    expect(error.extensions.code).toBe('UNAUTHENTICATED');
  });

  it('CA-16: con usuario lo devuelve', () => {
    const cliente = usuario('cliente');

    expect(requiereSesion({ usuario: cliente })).toBe(cliente);
  });
});

describe('F0.B · requiereRol', () => {
  it('CA-17: sin usuario lanza UNAUTHENTICATED', () => {
    const error = errorDe(() => requiereRol({ usuario: null }, 'admin'));

    expect(error.extensions.code).toBe('UNAUTHENTICATED');
  });

  it('CA-18: un cliente que pide rol admin recibe FORBIDDEN', () => {
    const error = errorDe(() => requiereRol({ usuario: usuario('cliente') }, 'admin'));

    expect(error.extensions.code).toBe('FORBIDDEN');
  });

  it('CA-19: una barista con roles permitidos barista y admin pasa y se devuelve', () => {
    const barista = usuario('barista');

    expect(requiereRol({ usuario: barista }, 'barista', 'admin')).toBe(barista);
  });
});
