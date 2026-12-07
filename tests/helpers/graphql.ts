import request from 'supertest';
import type { Request, Response } from 'express';
import type { GraphQLFormattedError } from 'graphql';
import type { ApolloServer } from '@apollo/server';

import app from '../../src/app';
import * as db from '../../src/db';
import { crearServidorApollo } from '../../src/graphql/servidor';
import { crearContexto, type Contexto } from '../../src/graphql/contexto';
import { crearSesion } from '../../src/middleware/sesion';
import { USUARIOS_INICIALES } from '../../src/inicializar';
import type { UsuarioSesion } from '../../src/tipos';
import { prepararBase } from './base';

/**
 * Helpers para probar la API GraphQL.
 *
 * - ejecutar(): nivel de resolvers. Usa server.executeOperation, sin HTTP,
 *   con un contexto armado igual que en producción (crearContexto) para un
 *   anónimo, un cliente, un mozo, una barista o un admin.
 * - agenteGraphQL(): nivel de integración HTTP. Usa Supertest contra
 *   POST /graphql y conserva la cookie de sesión entre peticiones.
 */

/** Quién ejecuta la operación en los tests de resolvers. */
export type Como = 'anonimo' | 'cliente' | 'mozo' | 'barista' | 'admin';

/** Usuario de la carga inicial (src/inicializar.ts) que representa cada rol. */
const USUARIO_POR_ROL: Record<Exclude<Como, 'anonimo'>, string> = {
  cliente: 'cliente',
  mozo: 'mozo',
  barista: 'barista',
  admin: 'valentina',
};

/** Variables de una operación GraphQL. */
export type Variables = Record<string, unknown>;

/** Resultado de una operación: lo mismo que viaja en el cuerpo de la respuesta. */
export interface ResultadoGraphQL<TData> {
  data: TData | null | undefined;
  errors: readonly GraphQLFormattedError[] | undefined;
}

/** Devuelve el extensions.code del primer error, o undefined si no hay errores. */
export function codigoDeError(resultado: ResultadoGraphQL<unknown>): string | undefined {
  const codigo = resultado.errors?.[0]?.extensions?.code;
  return typeof codigo === 'string' ? codigo : undefined;
}

// --- Nivel de resolvers ------------------------------------------------------

let servidor: ApolloServer<Contexto> | null = null;

/** Un único ApolloServer por archivo de test, con la misma configuración que producción. */
function obtenerServidor(): ApolloServer<Contexto> {
  if (!servidor) servidor = crearServidorApollo();
  return servidor;
}

/** Respuesta mínima de Express: lo único que usan los resolvers es la cookie. */
function respuestaDePrueba(): Response {
  const res = {
    cookie: () => res,
    clearCookie: () => res,
  };
  return res as unknown as Response;
}

/** Busca en la base el usuario de prueba de un rol; si no está, siembra la base. */
async function usuarioDePrueba(como: Exclude<Como, 'anonimo'>): Promise<UsuarioSesion> {
  const username = USUARIO_POR_ROL[como];
  const buscar = () =>
    db.query<UsuarioSesion>(
      'SELECT id, username, rol, nombre FROM usuarios WHERE username = $1',
      [username]
    );
  let { rows } = await buscar();
  if (rows.length === 0) {
    await prepararBase();
    ({ rows } = await buscar());
  }
  if (rows.length === 0) throw new Error(`No existe el usuario de prueba "${username}"`);
  return rows[0];
}

/**
 * Arma el contexto de una petición tal como lo haría Express: para un usuario
 * logueado se crea una sesión real del TP4 y la petición lleva su cookie sid.
 */
export async function contextoDePrueba(como: Como = 'anonimo'): Promise<Contexto> {
  const req = { headers: {} as Record<string, string> };
  const res = respuestaDePrueba();
  if (como !== 'anonimo') {
    const usuario = await usuarioDePrueba(como);
    const sid = crearSesion(req as unknown as Request, res, usuario);
    req.headers.cookie = `sid=${sid}`;
  }
  return crearContexto({ req: req as unknown as Request, res });
}

/**
 * Ejecuta una operación contra el esquema, sin HTTP.
 *
 * @example
 *   const r = await ejecutar<{ yo: { rol: string } | null }>('query Yo { yo { rol } }', {}, { como: 'barista' });
 *   expect(codigoDeError(r)).toBeUndefined();
 */
export async function ejecutar<TData = Record<string, unknown>>(
  operacion: string,
  variables: Variables = {},
  opciones: { como?: Como; contexto?: Contexto } = {}
): Promise<ResultadoGraphQL<TData>> {
  const contextValue = opciones.contexto ?? (await contextoDePrueba(opciones.como ?? 'anonimo'));
  const respuesta = await obtenerServidor().executeOperation<TData>(
    { query: operacion, variables },
    { contextValue }
  );
  if (respuesta.body.kind !== 'single') {
    throw new Error('La API no usa respuestas incrementales (@defer / @stream)');
  }
  return {
    data: respuesta.body.singleResult.data,
    errors: respuesta.body.singleResult.errors,
  };
}

// --- Nivel de integración HTTP ----------------------------------------------

/** Respuesta HTTP de POST /graphql, con el cuerpo ya separado en data y errors. */
export interface RespuestaGraphQL<TData> extends ResultadoGraphQL<TData> {
  status: number;
  respuesta: request.Response;
}

export interface AgenteGraphQL {
  /** El agente de Supertest, para peticiones que no son POST /graphql. */
  http: ReturnType<typeof request.agent>;
  /** POST /graphql con Content-Type application/json. Conserva la cookie de sesión. */
  consultar<TData = Record<string, unknown>>(
    operacion: string,
    variables?: Variables
  ): Promise<RespuestaGraphQL<TData>>;
  /**
   * Inicia sesión con el usuario de prueba de un rol usando la mutación login
   * (la implementa la Fase 2). La cookie queda guardada en el agente.
   */
  iniciarSesion(como: Exclude<Como, 'anonimo'>): Promise<RespuestaGraphQL<{ login: { id: string } }>>;
}

export function agenteGraphQL(): AgenteGraphQL {
  const http = request.agent(app);

  async function consultar<TData>(operacion: string, variables: Variables = {}) {
    const respuesta = await http
      .post('/graphql')
      .set('Content-Type', 'application/json')
      .send({ query: operacion, variables });
    const cuerpo = (respuesta.body ?? {}) as ResultadoGraphQL<TData>;
    return { status: respuesta.status, data: cuerpo.data, errors: cuerpo.errors, respuesta };
  }

  async function iniciarSesion(como: Exclude<Como, 'anonimo'>) {
    const username = USUARIO_POR_ROL[como];
    const usuario = USUARIOS_INICIALES.find((u) => u.username === username);
    if (!usuario) throw new Error(`No existe el usuario de prueba "${username}"`);
    return consultar<{ login: { id: string } }>(
      `mutation Login($usuario: String!, $contrasena: String!) {
        login(usuario: $usuario, contrasena: $contrasena) { id }
      }`,
      { usuario: usuario.username, contrasena: usuario.password }
    );
  }

  return { http, consultar, iniciarSesion };
}
