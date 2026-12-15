import { describe, it, expect, afterAll } from 'vitest';

import { agenteGraphQL } from '../helpers/graphql';
import { cerrarBase } from '../helpers/base';

/**
 * F3 · Falla 32: tamaño de petición sin límite (CA-1).
 * Spec: openspec/changes/archive/2026-12-13-f3-falla-32
 *
 * Cubre el ataque dentro de `npm run test:seguridad`. El resto de los criterios
 * está en tests/integracion/tamano.test.ts.
 */

afterAll(cerrarBase);

const BYTES = 200 * 1024;

describe('F3 · Falla 32: un cuerpo de más de 100 KB se rechaza', () => {
  it('CA-1: un documento de 200 KB se rechaza con 413', async () => {
    // Operación válida: un comentario GraphQL la lleva a 200 KB exactos.
    const base = JSON.stringify({ query: 'query Salud { __typename }\n# ' });
    const cuerpo = JSON.stringify({
      query: `query Salud { __typename }\n# ${'x'.repeat(BYTES - base.length)}`,
    });
    expect(Buffer.byteLength(cuerpo)).toBe(BYTES);

    const respuesta = await agenteGraphQL()
      .http.post('/graphql')
      .set('Content-Type', 'application/json')
      .send(cuerpo);

    expect(respuesta.status).toBe(413);
    expect(respuesta.body.errors).toHaveLength(1);
    expect(respuesta.body.errors?.[0]?.message).toBe('La petición supera el tamaño máximo de 100 KB.');
    expect(respuesta.body.errors?.[0]?.extensions?.code).toBe('BAD_REQUEST');
    expect(respuesta.body).not.toHaveProperty('data');
  });
});
