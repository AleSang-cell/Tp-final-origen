import { describe, it, expect, afterAll } from 'vitest';

import { agenteGraphQL } from '../helpers/graphql';
import { cerrarBase } from '../helpers/base';

/**
 * F3 · Falla 29: batching sin límite (CA-1).
 * Spec: openspec/changes/archive/2026-12-13-f3-falla-29
 *
 * Cubre el ataque dentro de `npm run test:seguridad`. El resto de los criterios
 * está en tests/integracion/batching.test.ts.
 */

afterAll(cerrarBase);

const LOGIN = 'mutation Entrar { login(usuario: "admin", contrasena: "x") { id } }';

describe('F3 · Falla 29: un arreglo de operaciones se rechaza', () => {
  it('CA-1: quinientos login en un solo POST se rechazan', async () => {
    const lote = Array.from({ length: 500 }, () => ({ query: LOGIN }));

    const respuesta = await agenteGraphQL()
      .http.post('/graphql')
      .set('Content-Type', 'application/json')
      .send(lote);

    expect(respuesta.status).toBe(400);
    expect(Array.isArray(respuesta.body)).toBe(false);
    expect(respuesta.body.errors).toHaveLength(1);
    expect(respuesta.body.errors?.[0]?.message).toBe('Se permite una sola operación por petición.');
    expect(respuesta.body.errors?.[0]?.extensions?.code).toBe('BAD_REQUEST');
    expect(respuesta.body).not.toHaveProperty('data');
  });
});
