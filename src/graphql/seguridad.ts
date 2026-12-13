import type { ApolloServerOptions } from '@apollo/server';
import { ApolloServerErrorCode, unwrapResolverError } from '@apollo/server/errors';
import type { NextFunction, Request, Response } from 'express';
import type { GraphQLFormattedError } from 'graphql';

import { origenPermitido } from '../middleware/csrf';
import type { Contexto } from './contexto';
import { CODIGOS } from './errores';

/**
 * Límites de seguridad de la API GraphQL.
 * Dueño: Alejo (Fase 3). Specs: openspec/changes/f3-errores y f3-csrf
 */

// --- formatError -------------------------------------------------------------

/** Mensajes fijos en castellano: nunca repiten la entrada del usuario. */
export const MENSAJES_ERROR = {
  VARIABLES_INVALIDAS: 'Las variables de la operación no son válidas.',
  SINTAXIS_INVALIDA: 'La operación no tiene una sintaxis válida.',
  OPERACION_INVALIDA: 'La operación no es válida para el esquema.',
  SOLICITUD_INVALIDA: 'Solicitud inválida.',
  ERROR_INTERNO: 'Error interno del servidor.',
  ORIGEN_NO_PERMITIDO: 'Origen no permitido.',
  UNA_OPERACION_POR_PETICION: 'Se permite una sola operación por petición.',
} as const;

/** Los cinco códigos del contrato (errores.ts): su mensaje llega sin cambios. */
const CODIGOS_ESPERADOS: ReadonlySet<string> = new Set(Object.values(CODIGOS));

/** Errores de la petición que arman graphql-js y Apollo, con su mensaje fijo. */
const MENSAJES_DE_PETICION: ReadonlyMap<string, string> = new Map([
  [ApolloServerErrorCode.GRAPHQL_PARSE_FAILED, MENSAJES_ERROR.SINTAXIS_INVALIDA],
  [ApolloServerErrorCode.GRAPHQL_VALIDATION_FAILED, MENSAJES_ERROR.OPERACION_INVALIDA],
  [ApolloServerErrorCode.BAD_REQUEST, MENSAJES_ERROR.SOLICITUD_INVALIDA],
  [ApolloServerErrorCode.OPERATION_RESOLUTION_FAILURE, MENSAJES_ERROR.SOLICITUD_INVALIDA],
  [ApolloServerErrorCode.PERSISTED_QUERY_NOT_FOUND, MENSAJES_ERROR.SOLICITUD_INVALIDA],
  [ApolloServerErrorCode.PERSISTED_QUERY_NOT_SUPPORTED, MENSAJES_ERROR.SOLICITUD_INVALIDA],
]);

type FormatError = NonNullable<ApolloServerOptions<Contexto>['formatError']>;

/** Arma el error que ve el cliente: solo message, locations, path y extensions.code. */
function errorParaCliente(
  formateado: GraphQLFormattedError,
  message: string,
  code: string
): GraphQLFormattedError {
  return {
    message,
    ...(formateado.locations && { locations: formateado.locations }),
    ...(formateado.path && { path: formateado.path }),
    extensions: { code },
  };
}

/**
 * Formatea cada error antes de mandarlo al cliente. Clasifica por
 * extensions.code y path, nunca por el texto del mensaje:
 *
 * 1. BAD_USER_INPUT sin path: vino de la coerción de variables → mensaje fijo.
 * 2. Uno de los cinco códigos del contrato → se conserva el mensaje.
 * 3. Error de petición de graphql-js o Apollo → se conserva el código, con mensaje fijo.
 * 4. Cualquier otro → INTERNAL_SERVER_ERROR genérico; el detalle va solo al log.
 */
export const formatError: FormatError = (formateado, error) => {
  const codigo = formateado.extensions?.code;

  if (typeof codigo === 'string') {
    if (codigo === CODIGOS.ENTRADA_INVALIDA && !formateado.path) {
      return errorParaCliente(formateado, MENSAJES_ERROR.VARIABLES_INVALIDAS, codigo);
    }
    if (CODIGOS_ESPERADOS.has(codigo)) {
      return errorParaCliente(formateado, formateado.message, codigo);
    }
    const mensajeDePeticion = MENSAJES_DE_PETICION.get(codigo);
    if (mensajeDePeticion) {
      return errorParaCliente(formateado, mensajeDePeticion, codigo);
    }
  }

  console.error('[graphql]', unwrapResolverError(error));
  return errorParaCliente(
    formateado,
    MENSAJES_ERROR.ERROR_INTERNO,
    ApolloServerErrorCode.INTERNAL_SERVER_ERROR
  );
};

// --- CSRF: control de Origin -------------------------------------------------

/**
 * Capa extra anti-CSRF del TP4, ahora también en /graphql: si la petición trae
 * Origin, tiene que ser el propio sitio. Va antes de express.json(), así una
 * petición rechazada ni se parsea. El mensaje es fijo: no repite el Origin.
 */
export function verificarOrigenGraphQL(req: Request, res: Response, next: NextFunction): void {
  if (origenPermitido(req)) {
    next();
    return;
  }
  res.status(403).json({
    errors: [
      {
        message: MENSAJES_ERROR.ORIGEN_NO_PERMITIDO,
        extensions: { code: CODIGOS.PROHIBIDO },
      },
    ],
  });
}

// --- Respuestas de error desde Express ---------------------------------------

/**
 * Responde un error con el formato GraphQL que lee el cliente, desde un
 * middleware de Express (antes de Apollo, así que no pasa por formatError):
 * un único error, con mensaje fijo y solo extensions.code.
 */
export function responderErrorGraphQL(res: Response, status: number, mensaje: string, codigo: string): void {
  res.status(status).json({ errors: [{ message: mensaje, extensions: { code: codigo } }] });
}

// --- Falla 29: batching ------------------------------------------------------

/**
 * Una sola operación por petición: un cuerpo JSON que sea un arreglo se
 * rechaza antes de llegar a Apollo, sin ejecutar ninguna operación. Va después
 * de express.json(), porque necesita el cuerpo ya parseado.
 */
export function rechazarLotes(req: Request, res: Response, next: NextFunction): void {
  if (Array.isArray(req.body)) {
    responderErrorGraphQL(
      res,
      400,
      MENSAJES_ERROR.UNA_OPERACION_POR_PETICION,
      ApolloServerErrorCode.BAD_REQUEST
    );
    return;
  }
  next();
}
