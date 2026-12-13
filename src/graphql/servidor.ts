import fs from 'fs';
import path from 'path';
import express, { type Express } from 'express';
import { ApolloServer, type ApolloServerOptionsWithTypeDefs } from '@apollo/server';
import { expressMiddleware } from '@apollo/server/express4';

import config from '../config';
import { crearContexto, type Contexto } from './contexto';
import { resolvers } from './resolvers';
import { formatError, verificarOrigenGraphQL } from './seguridad';

/** Tipo de resolvers que acepta Apollo (sin depender de @graphql-tools directo). */
type ResolversApollo = NonNullable<ApolloServerOptionsWithTypeDefs<Contexto>['resolvers']>;

/**
 * Servidor GraphQL (Apollo Server 4 sobre el Express del TP4).
 *
 * Dueño desde que se mergea la pieza 0.C: Alejo (Fase 3). Acá se agregan los
 * límites de seguridad de src/graphql/seguridad.ts (profundidad, costo, alias,
 * formatError, introspección, batching y tamaño del body).
 */

/** Esquema SDL: la única fuente de verdad. En test se suma schema.test.graphql. */
export function leerEsquema(): string {
  const base = fs.readFileSync(path.join(__dirname, 'schema.graphql'), 'utf8');
  if (config.nodeEnv !== 'test') return base;
  const soloTest = fs.readFileSync(path.join(__dirname, 'schema.test.graphql'), 'utf8');
  return `${base}\n${soloTest}`;
}

/**
 * Crea el ApolloServer. Lo usan montarGraphQL() y el helper de tests
 * ejecutar(), así los tests de resolvers prueban la misma configuración.
 */
export function crearServidorApollo(): ApolloServer<Contexto> {
  return new ApolloServer<Contexto>({
    typeDefs: leerEsquema(),
    resolvers: resolvers as ResolversApollo,
    // Nunca mandar el stack trace al cliente (fallas 21-22 del TP4).
    includeStacktraceInErrorResponses: false,
    // Mensajes fijos en castellano y sin detalle interno (spec f3-errores).
    formatError,
    // Rechaza las peticiones «simples» que un navegador manda sin preflight
    // (falla 8 del TP4). Explícito para no depender del valor por defecto.
    csrfPrevention: true,
  });
}

/**
 * Monta POST /graphql en la app. Se llama una sola vez desde app.ts, ANTES
 * del express.json global, para que este endpoint tenga su propio parser.
 *
 * El arranque es en segundo plano: app.ts sigue exportando la app de forma
 * síncrona y Apollo espera a terminar de arrancar antes de atender.
 */
export function montarGraphQL(app: Express): ApolloServer<Contexto> {
  const servidor = crearServidorApollo();
  servidor.startInBackgroundHandlingStartupErrorsByLoggingAndFailingAllRequests();

  app.use(
    '/graphql',
    // Si viene Origin, tiene que ser el propio sitio (spec f3-csrf).
    verificarOrigenGraphQL,
    // Límite por defecto de express.json: 100 KB. Alejo lo fija explícito (falla 32).
    express.json(),
    expressMiddleware(servidor, { context: crearContexto })
  );

  return servidor;
}
