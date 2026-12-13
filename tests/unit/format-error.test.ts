import { describe, it, expect, vi, beforeEach, afterEach, type MockInstance } from 'vitest';
import { GraphQLError, type GraphQLFormattedError } from 'graphql';

import {
  errorEntrada,
  noEncontrado,
  noAutenticado,
  prohibido,
  demasiadosIntentos,
} from '../../src/graphql/errores';
import { formatError } from '../../src/graphql/seguridad';

/**
 * F3 · Errores GraphQL: formatError (CA-1 a CA-5, CA-10 y CA-11).
 * Spec: openspec/changes/f3-errores
 *
 * Los errores se arman a mano como los entrega Apollo: el primer argumento es
 * el error ya formateado (toJSON) y el segundo, el GraphQLError original.
 */

const MENSAJE_INTERNO = 'Error interno del servidor.';

/** Formato de un error lanzado desde un resolver (con path), como lo arma Apollo. */
function desdeResolver(error: GraphQLError): GraphQLFormattedError {
  return { ...error.toJSON(), path: ['pedido'] };
}

/** Error de la base del CA-3 y CA-5, envuelto como lo envuelve Apollo. */
function errorDeLaBase(): GraphQLError {
  const original = new Error('relation "pedidos_x" does not exist');
  original.stack = [
    'error: relation "pedidos_x" does not exist',
    '    at buscarPedido (src/services/pedidos.service.ts:42:11)',
  ].join('\n');
  return new GraphQLError(original.message, {
    originalError: original,
    path: ['pedido'],
    extensions: {
      code: 'INTERNAL_SERVER_ERROR',
      stacktrace: original.stack.split('\n'),
    },
  });
}

/** Pasa un argumento de console.error a texto, sin perder el mensaje de un Error. */
function aTexto(argumento: unknown): string {
  return argumento instanceof Error ? `${argumento.message}\n${argumento.stack ?? ''}` : String(argumento);
}

describe('F3 · formatError', () => {
  let espiaLog: MockInstance<typeof console.error>;

  beforeEach(() => {
    espiaLog = vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    espiaLog.mockRestore();
  });

  it('CA-1: los cinco códigos del contrato conservan su message y su code', () => {
    const esperados = [
      errorEntrada('La cantidad debe estar entre 1 y 20'),
      noEncontrado('El pedido no existe.'),
      noAutenticado(),
      prohibido(),
      demasiadosIntentos(),
    ];

    for (const error of esperados) {
      const resultado = formatError(desdeResolver(error), error);

      expect(resultado.message).toBe(error.message);
      expect(resultado.extensions?.code).toBe(error.extensions.code);
    }
  });

  it('CA-2: un TOO_MANY_REQUESTS sin path (fuera de un resolver) se conserva', () => {
    const error = demasiadosIntentos('Demasiados intentos. Probá de nuevo más tarde.');

    const resultado = formatError(error.toJSON(), error);

    expect(resultado.path).toBeUndefined();
    expect(resultado.message).toBe('Demasiados intentos. Probá de nuevo más tarde.');
    expect(resultado.extensions?.code).toBe('TOO_MANY_REQUESTS');
  });

  it('CA-3: un error de la base sale como INTERNAL_SERVER_ERROR sin SQL ni stack', () => {
    const error = errorDeLaBase();

    const resultado = formatError(error.toJSON(), error);
    const json = JSON.stringify(resultado);

    expect(resultado.message).toBe(MENSAJE_INTERNO);
    expect(resultado.extensions?.code).toBe('INTERNAL_SERVER_ERROR');
    expect(json).not.toContain('pedidos_x');
    expect(json).not.toContain('relation');
    expect(json).not.toContain('.ts');
    expect(json).not.toContain('stacktrace');
  });

  it('CA-4: un código desconocido se trata como no previsto', () => {
    const error = new GraphQLError('connect ECONNREFUSED 127.0.0.1:5432', {
      path: ['pedido'],
      extensions: { code: 'ECONNREFUSED' },
    });

    const resultado = formatError(error.toJSON(), error);

    expect(resultado.message).toBe(MENSAJE_INTERNO);
    expect(resultado.extensions?.code).toBe('INTERNAL_SERVER_ERROR');
  });

  it('CA-5: el detalle del error no previsto queda en el log y no llega al cliente', () => {
    const error = errorDeLaBase();

    const resultado = formatError(error.toJSON(), error);

    const registrado = espiaLog.mock.calls.flat().map(aTexto).join('\n');
    expect(registrado).toContain('relation "pedidos_x" does not exist');
    expect(JSON.stringify(resultado)).not.toContain('pedidos_x');
  });

  it('CA-10: un error no previsto deja en extensions solo la clave code', () => {
    const error = new GraphQLError('fallo interno', {
      path: ['pedido'],
      extensions: {
        code: 'INTERNAL_SERVER_ERROR',
        stacktrace: ['Error: fallo interno', '    at src/services/pedidos.service.ts:1:1'],
        sql: 'SELECT * FROM pedidos_x',
      },
    });

    const resultado = formatError(error.toJSON(), error);

    expect(resultado.extensions).toEqual({ code: 'INTERNAL_SERVER_ERROR' });
  });

  it('CA-11: un error FORBIDDEN tampoco arrastra claves extra y conserva el message', () => {
    const error = new GraphQLError('No tenés permisos para esta operación.', {
      path: ['pedido'],
      extensions: { code: 'FORBIDDEN', detalle: 'rol=cliente' },
    });

    const resultado = formatError(error.toJSON(), error);

    expect(resultado.extensions).toEqual({ code: 'FORBIDDEN' });
    expect(resultado.message).toBe('No tenés permisos para esta operación.');
  });
});
