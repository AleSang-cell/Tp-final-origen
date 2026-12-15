import type { ApolloServerOptions, ApolloServerPlugin } from '@apollo/server';
import { ApolloServerErrorCode, unwrapResolverError } from '@apollo/server/errors';
import type { NextFunction, Request, Response } from 'express';
import {
  getNullableType,
  getVariableValues,
  GraphQLError,
  isListType,
  Kind,
  type DocumentNode,
  type FragmentDefinitionNode,
  type GraphQLFormattedError,
  type GraphQLSchema,
  type OperationDefinitionNode,
  type SelectionSetNode,
  type ValidationRule,
} from 'graphql';
import depthLimit from 'graphql-depth-limit';
import { getComplexity, type ComplexityEstimator } from 'graphql-query-complexity';

import { origenPermitido } from '../middleware/csrf';
import type { Contexto } from './contexto';
import { CODIGOS } from './errores';

/**
 * Límites de seguridad de la API GraphQL.
 * Dueño: Alejo (Fase 3). Specs: openspec/changes/f3-errores, f3-csrf, f3-falla-26, f3-falla-27, f3-falla-28, f3-falla-31 y f3-falla-32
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
  CUERPO_DEMASIADO_GRANDE: 'La petición supera el tamaño máximo de 100 KB.',
  JSON_INVALIDO: 'El cuerpo de la petición no es un JSON válido.',
  DEMASIADOS_ALIAS: 'La operación tiene demasiados alias.',
  DEMASIADO_COSTOSA: 'La operación es demasiado costosa.',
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
  responderErrorGraphQL(res, 403, MENSAJES_ERROR.ORIGEN_NO_PERMITIDO, CODIGOS.PROHIBIDO);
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

// --- Falla 26: alias -----------------------------------------------------------

/** Máximo de alias por operación (AGENTS.md). La barra usa 2. */
export const LIMITE_ALIAS = 10;

/** Fragmentos con nombre de un documento, por nombre. */
export type FragmentosPorNombre = ReadonlyMap<string, FragmentDefinitionNode>;

function contarEnSeleccion(seleccion: SelectionSetNode, fragmentos: FragmentosPorNombre): number {
  let total = 0;
  for (const nodo of seleccion.selections) {
    if (nodo.kind === Kind.FIELD) {
      if (nodo.alias) total += 1;
      if (nodo.selectionSet) total += contarEnSeleccion(nodo.selectionSet, fragmentos);
    } else if (nodo.kind === Kind.INLINE_FRAGMENT) {
      total += contarEnSeleccion(nodo.selectionSet, fragmentos);
    } else {
      // Cada uso de un fragmento con nombre suma sus alias otra vez.
      const fragmento = fragmentos.get(nodo.name.value);
      if (fragmento) total += contarEnSeleccion(fragmento.selectionSet, fragmentos);
    }
  }
  return total;
}

/**
 * Cuenta los campos con alias de una operación, en todos los niveles, en los
 * fragmentos inline y en cada uso de un fragmento con nombre. Puede sobrestimar
 * (dos usos iguales se fusionan al ejecutar), nunca subestima. No entra en un
 * bucle porque se llama después de la validación (regla NoFragmentCycles).
 */
export function contarAlias(operacion: OperationDefinitionNode, fragmentos: FragmentosPorNombre): number {
  return contarEnSeleccion(operacion.selectionSet, fragmentos);
}

/**
 * Falla 26: rechaza la operación con más de LIMITE_ALIAS alias antes de ejecutar
 * cualquier campo. Va en didResolveOperation y no como regla de validación para
 * conservar TOO_MANY_REQUESTS y su mensaje; extensions.http fija el 400 (Apollo
 * lo quita antes de responder) y sin él Apollo respondería 500.
 */
export const pluginLimiteAlias: ApolloServerPlugin<Contexto> = {
  async requestDidStart() {
    return {
      async didResolveOperation({ operation, document }) {
        // Apollo ya eligió la operación en este punto; el tipo admite undefined.
        if (!operation) return;
        const fragmentos = new Map<string, FragmentDefinitionNode>();
        for (const definicion of document.definitions) {
          if (definicion.kind === Kind.FRAGMENT_DEFINITION) fragmentos.set(definicion.name.value, definicion);
        }
        if (contarAlias(operation, fragmentos) > LIMITE_ALIAS) {
          throw new GraphQLError(MENSAJES_ERROR.DEMASIADOS_ALIAS, {
            extensions: { code: CODIGOS.DEMASIADOS_INTENTOS, http: { status: 400 } },
          });
        }
      },
    };
  },
};

// --- Falla 27: profundidad --------------------------------------------------

/**
 * Máximo de niveles de anidamiento por operación (AGENTS.md). Un campo está en
 * el nivel igual a la cantidad de { } que lo rodean. La barra usa 3.
 */
export const LIMITE_PROFUNDIDAD = 6;

/**
 * Falla 27: rechaza en la validación, antes de ejecutar, cualquier operación del
 * documento con un campo más hondo que LIMITE_PROFUNDIDAD. Sigue los fragmentos
 * sin sumar un nivel por ellos, corta los ciclos apenas pasa el tope e ignora
 * los campos __…. Apollo lo devuelve como GRAPHQL_VALIDATION_FAILED con HTTP
 * 400, y formatError cambia el mensaje de la librería (en inglés, con el nombre
 * de la operación) por el fijo de validación.
 */
export const reglaProfundidad: ValidationRule = depthLimit(LIMITE_PROFUNDIDAD);

// --- Falla 28: costo ----------------------------------------------------------

/** Costo máximo por operación (spec f3-falla-28). La barra cuesta 8 600. */
export const LIMITE_COSTO = 15_000;

/** Máximo de elementos por página: el `limite` que validan productos y pedidos. */
const TAMANIO_MAXIMO_LISTA = 50;

/** Listas sin `limite` con un máximo propio, por tipo y campo. */
const TAMANIO_POR_CAMPO: Readonly<Record<string, number>> = { 'Pedido.items': 20 };

/** Un `limite` inválido no se usa: cuenta 50 y lo rechaza el resolver. */
function tamanioDeLista(campo: string, limite: unknown): number {
  if (typeof limite === 'number' && Number.isInteger(limite) && limite >= 1 && limite <= TAMANIO_MAXIMO_LISTA) {
    return limite;
  }
  return TAMANIO_POR_CAMPO[campo] ?? TAMANIO_MAXIMO_LISTA;
}

/**
 * Modelo de costo: un escalar cuesta 1; un objeto, 1 más su selección; una
 * lista, su tamaño posible por (1 más su selección); la introspección, 0.
 */
export const estimadorCosto: ComplexityEstimator = ({ type, field, args, childComplexity }) => {
  if (field.name.startsWith('__')) return 0;
  const costoDeUno = 1 + childComplexity;
  if (!isListType(getNullableType(field.type))) return costoDeUno;
  return tamanioDeLista(`${type.name}.${field.name}`, args.limite) * costoDeUno;
};

/** Operación a medir. operationName hace falta si el documento trae más de una. */
export interface OperacionAMedir {
  schema: GraphQLSchema;
  document: DocumentNode;
  operationName?: string;
  variables?: Record<string, unknown>;
}

/**
 * Costo de una operación, con sus fragmentos y variables. Lanza un error si no
 * se puede calcular: variables o argumentos inválidos, o más de 10 000 nodos
 * (tope de la librería).
 */
export function calcularCosto({ schema, document, operationName, variables }: OperacionAMedir): number {
  return getComplexity({ schema, query: document, operationName, variables, estimators: [estimadorCosto] });
}

/**
 * Indica si la operación supera LIMITE_COSTO. Si la librería no puede medirla
 * (GraphQLError) cuenta como superado: dejarla pasar permitiría esquivar el tope
 * sumando un argumento inválido a una consulta cara. Cualquier otro error es una
 * falla nuestra y sigue su curso: termina en INTERNAL_SERVER_ERROR y en el log.
 */
function superaLimiteCosto(operacion: OperacionAMedir): boolean {
  try {
    return calcularCosto(operacion) > LIMITE_COSTO;
  } catch (error) {
    if (error instanceof GraphQLError) return true;
    throw error;
  }
}

/**
 * Falla 28: rechaza la operación de costo mayor a LIMITE_COSTO antes de ejecutar
 * cualquier campo. Va en didResolveOperation por los mismos motivos que
 * pluginLimiteAlias. Es 400 y no 429: repetirla más tarde nunca va a funcionar.
 */
export const pluginLimiteCosto: ApolloServerPlugin<Contexto> = {
  async requestDidStart() {
    return {
      async didResolveOperation({ schema, document, operation, request }) {
        // Apollo ya eligió la operación en este punto; el tipo admite undefined.
        if (!operation) return;
        const variables = request.variables ?? {};
        // Con variables inválidas no se ejecuta ningún campo: Apollo responde
        // BAD_USER_INPUT en el paso siguiente.
        if (getVariableValues(schema, operation.variableDefinitions ?? [], variables).errors) return;

        if (superaLimiteCosto({ schema, document, operationName: operation.name?.value, variables })) {
          throw new GraphQLError(MENSAJES_ERROR.DEMASIADO_COSTOSA, {
            extensions: { code: CODIGOS.DEMASIADOS_INTENTOS, http: { status: 400 } },
          });
        }
      },
    };
  },
};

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

// --- Falla 31: sugerencias ---------------------------------------------------

/** Frase final «Did you mean …?» de graphql-js 16, con una o varias sugerencias. */
const SUGERENCIA = / ?Did you mean .+\?$/;

/**
 * Quita la sugerencia del final de un mensaje y deja intacto el resto.
 * Anclada al final para no tocar un texto que la incluya en el medio.
 */
export function quitarSugerencias(mensaje: string): string {
  return mensaje.replace(SUGERENCIA, '');
}

/**
 * Falla 31: ningún error sugiere nombres del esquema. didEncounterErrors recibe
 * los errores de todas las etapas (validación, variables y ejecución) antes de
 * formatError, así cubre también los de variables, que
 * hideSchemaDetailsFromClientErrors no limpia.
 */
export const pluginSinSugerencias: ApolloServerPlugin<Contexto> = {
  async requestDidStart() {
    return {
      async didEncounterErrors({ errors }) {
        for (const error of errors) {
          error.message = quitarSugerencias(error.message);
        }
      },
    };
  },
};

// --- Falla 32: tamaño del cuerpo ---------------------------------------------

/**
 * Tamaño máximo del cuerpo de POST /graphql, medido después de descomprimir.
 * Lo usa express.json() en montarGraphQL(); el mensaje del 413 lo cita.
 */
export const LIMITE_CUERPO_GRAPHQL = '100kb';

/** Error que lanza express.json() (body-parser): trae type y un status 4xx. */
interface ErrorDelCuerpo {
  type: string;
  status: number;
}

function esErrorDelCuerpo(err: unknown): err is ErrorDelCuerpo {
  return (
    typeof err === 'object' &&
    err !== null &&
    'type' in err &&
    typeof err.type === 'string' &&
    'status' in err &&
    typeof err.status === 'number' &&
    err.status >= 400 &&
    err.status < 500
  );
}

/**
 * Falla 32: responde con formato GraphQL los cuerpos que express.json() no
 * pudo leer, antes de que lleguen al manejador de errores de REST.
 * Express lo reconoce como manejador de errores por sus cuatro parámetros.
 * Lo que no es un error del parser sigue con next(err) al manejador global.
 */
export function manejarErroresCuerpo(err: unknown, _req: Request, res: Response, next: NextFunction): void {
  if (!esErrorDelCuerpo(err)) {
    next(err);
    return;
  }
  // Solo el tipo y el status: nunca el cuerpo recibido.
  console.error('[graphql] cuerpo rechazado', { type: err.type, status: err.status });

  if (err.type === 'entity.too.large') {
    responderErrorGraphQL(res, 413, MENSAJES_ERROR.CUERPO_DEMASIADO_GRANDE, ApolloServerErrorCode.BAD_REQUEST);
  } else if (err.type === 'entity.parse.failed') {
    responderErrorGraphQL(res, 400, MENSAJES_ERROR.JSON_INVALIDO, ApolloServerErrorCode.BAD_REQUEST);
  } else {
    responderErrorGraphQL(res, err.status, MENSAJES_ERROR.SOLICITUD_INVALIDA, ApolloServerErrorCode.BAD_REQUEST);
  }
}
