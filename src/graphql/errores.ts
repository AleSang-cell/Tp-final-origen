import { GraphQLError } from 'graphql';

/**
 * Errores esperados de la API, cada uno con su extensions.code.
 * Dueño: Gian (pieza 0.B). Spec: openspec/changes/f0b-contrato-graphql
 *
 * Cada constructor DEVUELVE el error (no lo lanza), para escribir:
 *   throw errorEntrada('La cantidad debe estar entre 1 y 20');
 *
 * Los mensajes son en castellano y nunca incluyen la entrada del usuario
 * (fallas 5 a 7 del TP4). INTERNAL_SERVER_ERROR no tiene constructor: lo
 * asigna formatError (Fase 3) a todo error no previsto.
 */

export const CODIGOS = {
  ENTRADA_INVALIDA: 'BAD_USER_INPUT',
  NO_ENCONTRADO: 'NOT_FOUND',
  NO_AUTENTICADO: 'UNAUTHENTICATED',
  PROHIBIDO: 'FORBIDDEN',
  DEMASIADOS_INTENTOS: 'TOO_MANY_REQUESTS',
} as const;

export type CodigoError = (typeof CODIGOS)[keyof typeof CODIGOS];

/** Mensajes por defecto (los mismos que usaba el middleware de REST del TP4). */
export const MENSAJES = {
  NO_AUTENTICADO: 'Necesitás iniciar sesión.',
  PROHIBIDO: 'No tenés permisos para esta operación.',
  DEMASIADOS_INTENTOS: 'Demasiados intentos. Probá de nuevo más tarde.',
} as const;

function crearError(mensaje: string, code: CodigoError): GraphQLError {
  return new GraphQLError(mensaje, { extensions: { code } });
}

/** Entrada inválida (validación con Zod, transición de estado imposible...). */
export function errorEntrada(mensaje: string): GraphQLError {
  return crearError(mensaje, CODIGOS.ENTRADA_INVALIDA);
}

/** El recurso pedido no existe. */
export function noEncontrado(mensaje: string): GraphQLError {
  return crearError(mensaje, CODIGOS.NO_ENCONTRADO);
}

/** La operación necesita una sesión iniciada. */
export function noAutenticado(mensaje: string = MENSAJES.NO_AUTENTICADO): GraphQLError {
  return crearError(mensaje, CODIGOS.NO_AUTENTICADO);
}

/** Hay sesión, pero el rol no alcanza. */
export function prohibido(mensaje: string = MENSAJES.PROHIBIDO): GraphQLError {
  return crearError(mensaje, CODIGOS.PROHIBIDO);
}

/** Se superó un límite de intentos o de costo. */
export function demasiadosIntentos(mensaje: string = MENSAJES.DEMASIADOS_INTENTOS): GraphQLError {
  return crearError(mensaje, CODIGOS.DEMASIADOS_INTENTOS);
}
