import { describe, it, expect, afterAll } from 'vitest';
import { agenteGraphQL } from '../helpers/graphql';
import { cerrarBase } from '../helpers/base';

afterAll(cerrarBase);

describe('F1 · Endpoint único POST /graphql', () => {
  it('CA-1: una consulta por POST responde 200 con data y sin errors', async () => {
    const r = await agenteGraphQL().consultar<{ __typename: string }>('query Salud { __typename }');

    expect(r.status).toBe(200);
    expect(r.data?.__typename).toBe('Query');
    expect(r.errors).toBeUndefined();
  });

  it('CA-2: un documento inválido devuelve errors con GRAPHQL_PARSE_FAILED, en JSON y sin stack trace', async () => {
    const r = await agenteGraphQL().consultar('query Rota { __typename ');

    expect(r.respuesta.headers['content-type']).toMatch(/application\/json/);
    expect(r.errors?.[0]?.extensions?.code).toBe('GRAPHQL_PARSE_FAILED');
    expect(JSON.stringify(r.respuesta.body)).not.toMatch(/stacktrace/i);
  });

  it('CA-3: una mutación por GET se rechaza con 405', async () => {
    const respuesta = await agenteGraphQL()
      .http.get('/graphql')
      .query({ query: 'mutation Prueba { __typename }' })
      // Pasa csrfPrevention: así el rechazo es por el método, no por CSRF.
      .set('apollo-require-preflight', 'true');

    expect(respuesta.status).toBe(405);
    expect(respuesta.body.errors).toBeDefined();
    expect(respuesta.body.data ?? null).toBeNull();
  });

  it('CA-4: el healthcheck REST sigue respondiendo con GraphQL montado', async () => {
    const respuesta = await agenteGraphQL().http.get('/api/salud');

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.ok).toBe(true);
  });
});
