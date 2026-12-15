import fs from 'fs';
import path from 'path';
import express, { type Express } from 'express';
import { ApolloServer, type ApolloServerOptionsWithTypeDefs } from '@apollo/server';
import { expressMiddleware } from '@apollo/server/express4';
import { ApolloServerPluginLandingPageDisabled } from '@apollo/server/plugin/disabled';

import config from '../config';
import { crearContexto, type Contexto } from './contexto';
import { resolvers } from './resolvers';
import {
  formatError,
  LIMITE_CUERPO_GRAPHQL,
  manejarErroresCuerpo,
  pluginLimiteAlias,
  pluginLimiteCosto,
  pluginSinSugerencias,
  rechazarLotes,
  reglaProfundidad,
  verificarOrigenGraphQL,
} from './seguridad';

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
export function leerEsquema(entorno: string = config.nodeEnv): string {
  const base = fs.readFileSync(path.join(__dirname, 'schema.graphql'), 'utf8');
  if (entorno !== 'test') return base;
  const soloTest = fs.readFileSync(path.join(__dirname, 'schema.test.graphql'), 'utf8');
  return `${base}\n${soloTest}`;
}

/**
 * Crea el ApolloServer. Lo usan montarGraphQL() y el helper de tests
 * ejecutar(), así los tests de resolvers prueban la misma configuración.
 *
 * El entorno sale de la configuración de la app; los tests lo pasan para crear
 * el servidor de producción sin cambiar NODE_ENV del proceso (spec f3-falla-25).
 */
export function crearServidorApollo(entorno: string = config.nodeEnv): ApolloServer<Contexto> {
  // Vitest también crea servidores de producción y desarrollo en un proceso de test.
  // El mapa global se comparte entre instancias. Filtrar sobre una copia.
  const efectivos = { ...resolvers };
  if (entorno !== 'test') {
    efectivos.Mutation = { ...resolvers.Mutation };
    delete efectivos.Mutation.resetear;
    delete efectivos.Mutation.sembrar;
  }
  return new ApolloServer<Contexto>({
    typeDefs: leerEsquema(entorno),
    resolvers: efectivos as ResolversApollo,
    // Nunca mandar el stack trace al cliente (fallas 21-22 del TP4).
    includeStacktraceInErrorResponses: false,
    // Mensajes fijos en castellano y sin detalle interno (spec f3-errores).
    formatError,
    // Rechaza las peticiones «simples» que un navegador manda sin preflight
    // (falla 8 del TP4). Explícito para no depender del valor por defecto.
    csrfPrevention: true,
    // Falla 29: sin lotes de operaciones. Segunda capa, detrás de rechazarLotes.
    allowBatchedHttpRequests: false,
    // Falla 25: en producción nadie descarga el esquema con __schema / __type.
    introspection: entorno !== 'production',
    // Falla 31: sin «Did you mean…» en ningún entorno. La opción de Apollo limpia
    // la validación; pluginSinSugerencias cubre además los errores de variables.
    hideSchemaDetailsFromClientErrors: true,
    // Falla 27: más de LIMITE_PROFUNDIDAD niveles se rechaza en la validación.
    validationRules: [reglaProfundidad],
    // Sin Sandbox ni landing page en ningún entorno: GET /graphql nunca da HTML.
    // Falla 26: más de LIMITE_ALIAS alias se rechaza antes de ejecutar.
    // Falla 28: más de LIMITE_COSTO de costo, también. Va después del de alias.
    plugins: [
      ApolloServerPluginLandingPageDisabled(),
      pluginSinSugerencias,
      pluginLimiteAlias,
      pluginLimiteCosto,
    ],
  });
}

/**
 * Monta POST /graphql en la app. Se llama una sola vez desde app.ts, ANTES
 * del express.json global, para que este endpoint tenga su propio parser.
 *
 * El arranque es en segundo plano: app.ts sigue exportando la app de forma
 * síncrona y Apollo espera a terminar de arrancar antes de atender.
 */
export function montarGraphQL(app: Express, entorno: string = config.nodeEnv): ApolloServer<Contexto> {
  const servidor = crearServidorApollo(entorno);
  servidor.startInBackgroundHandlingStartupErrorsByLoggingAndFailingAllRequests();

  app.use(
    '/graphql',
    // Si viene Origin, tiene que ser el propio sitio (spec f3-csrf).
    verificarOrigenGraphQL,
    // Falla 32: hasta 100 KB, medidos después de descomprimir.
    express.json({ limit: LIMITE_CUERPO_GRAPHQL }),
    // Una sola operación por petición: un arreglo se rechaza (falla 29).
    rechazarLotes,
    expressMiddleware(servidor, { context: crearContexto }),
    // Falla 32: los cuerpos ilegibles se responden con formato GraphQL.
    manejarErroresCuerpo
  );

  return servidor;
}
