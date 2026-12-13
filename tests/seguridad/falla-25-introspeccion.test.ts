import { describe, it, expect, afterAll } from 'vitest';
import express from 'express';
import request from 'supertest';
import type { ApolloServer } from '@apollo/server';

import { crearServidorApollo, montarGraphQL } from '../../src/graphql/servidor';
import type { Contexto } from '../../src/graphql/contexto';
import { contextoDePrueba, type ResultadoGraphQL } from '../helpers/graphql';
import { cerrarBase } from '../helpers/base';

/**
 * F3 · Falla 25: introspección abierta en producción (CA-1 a CA-6).
 * Spec: openspec/changes/f3-falla-25
 *
 * El servidor se crea para un entorno dado ('production' o 'development')
 * sin tocar process.env.NODE_ENV: el proceso de tests sigue en 'test'.
 * Se verifican el código, la ausencia de data y de cambiarRol, nunca el texto.
 */

type Entorno = 'production' | 'development';

const servidores: ApolloServer<Contexto>[] = [];

afterAll(async () => {
  await Promise.all(servidores.map((servidor) => servidor.stop()));
  await cerrarBase();
});

/** Ejecuta una operación, sin HTTP, contra el servidor creado para un entorno. */
async function ejecutarEn<TData>(entorno: Entorno, operacion: string): Promise<ResultadoGraphQL<TData>> {
  const servidor = crearServidorApollo(entorno);
  servidores.push(servidor);
  const respuesta = await servidor.executeOperation<TData>(
    { query: operacion },
    { contextValue: await contextoDePrueba('anonimo') }
  );
  if (respuesta.body.kind !== 'single') {
    throw new Error('La API no usa respuestas incrementales (@defer / @stream)');
  }
  return {
    data: respuesta.body.singleResult.data,
    errors: respuesta.body.singleResult.errors,
  };
}

/** Pide GET /graphql como un navegador, con /graphql montado para un entorno. */
async function pedirHtmlEn(entorno: Entorno) {
  const app = express();
  servidores.push(montarGraphQL(app, entorno));
  return request(app).get('/graphql').set('Accept', 'text/html');
}

describe('F3 · Falla 25: sin introspección en producción', () => {
  it('CA-1: una consulta __schema en producción se rechaza', async () => {
    const r = await ejecutarEn('production', 'query Esquema { __schema { mutationType { fields { name } } } }');

    expect(r.errors?.[0]?.extensions?.code).toBe('GRAPHQL_VALIDATION_FAILED');
    expect(r.data).toBeUndefined();
    expect(JSON.stringify(r)).not.toContain('cambiarRol');
  });

  it('CA-2: una consulta __type en producción se rechaza', async () => {
    const r = await ejecutarEn('production', 'query Tipo { __type(name: "Mutation") { fields { name } } }');

    expect(r.errors?.[0]?.extensions?.code).toBe('GRAPHQL_VALIDATION_FAILED');
    expect(r.data).toBeUndefined();
    expect(JSON.stringify(r)).not.toContain('cambiarRol');
  });
});

describe('F3 · Falla 25: __typename sigue disponible en producción', () => {
  it('CA-3: el health-check funciona en producción', async () => {
    const r = await ejecutarEn<{ __typename: string }>('production', 'query Salud { __typename }');

    expect(r.data?.__typename).toBe('Query');
    expect(r.errors).toBeUndefined();
  });
});

describe('F3 · Falla 25: introspección disponible fuera de producción', () => {
  it('CA-4: en desarrollo la introspección responde', async () => {
    const r = await ejecutarEn<{ __schema: { queryType: { name: string } } }>(
      'development',
      'query Esquema { __schema { queryType { name } } }'
    );

    expect(r.data?.__schema.queryType.name).toBe('Query');
    expect(r.errors).toBeUndefined();
  });
});

describe('F3 · Falla 25: sin páginas de exploración', () => {
  it('CA-5: en producción GET /graphql no devuelve HTML', async () => {
    const respuesta = await pedirHtmlEn('production');

    expect(respuesta.headers['content-type'] ?? '').not.toMatch(/text\/html/i);
    expect(respuesta.text).not.toMatch(/sandbox|playground/i);
  });

  it('CA-6: en desarrollo tampoco hay Sandbox', async () => {
    const respuesta = await pedirHtmlEn('development');

    expect(respuesta.headers['content-type'] ?? '').not.toMatch(/text\/html/i);
    expect(respuesta.text).not.toMatch(/sandbox|playground/i);
  });
});
