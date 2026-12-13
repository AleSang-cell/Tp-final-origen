import { describe, it, expect, afterAll } from 'vitest';
import { agenteGraphQL } from '../helpers/graphql';
import { cerrarBase } from '../helpers/base';

/**
 * F3 · Falla 29: batching sin límite (CA-1 a CA-5).
 * Spec: openspec/changes/f3-falla-29
 *
 * Los arreglos se mandan con agenteGraphQL().http, porque consultar() siempre
 * envía un objeto con una sola operación.
 */

afterAll(cerrarBase);

const MENSAJE_LOTE = 'Se permite una sola operación por petición.';
const LOGIN = 'mutation Entrar { login(usuario: "admin", contrasena: "x") { id } }';

/** POST /graphql con un cuerpo JSON cualquiera (objeto o arreglo). */
function enviar(cuerpo: object) {
  return agenteGraphQL().http.post('/graphql').set('Content-Type', 'application/json').send(cuerpo);
}

/** Arreglo de 500 login, como en el CA-1 y el CA-5. */
function quinientosLogin() {
  return Array.from({ length: 500 }, () => ({ query: LOGIN }));
}

describe('F3 · Falla 29: un arreglo de operaciones se rechaza', () => {
  it('CA-1: quinientos login en un solo POST se rechazan', async () => {
    const respuesta = await enviar(quinientosLogin());

    expect(respuesta.status).toBe(400);
    expect(Array.isArray(respuesta.body)).toBe(false);
    expect(respuesta.body.errors).toHaveLength(1);
    expect(respuesta.body.errors?.[0]?.message).toBe(MENSAJE_LOTE);
    expect(respuesta.body.errors?.[0]?.extensions?.code).toBe('BAD_REQUEST');
    expect(respuesta.body).not.toHaveProperty('data');
  });

  it('CA-2: un arreglo con una sola operación también se rechaza', async () => {
    const respuesta = await enviar([{ query: 'query Salud { __typename }' }]);

    expect(respuesta.status).toBe(400);
    expect(respuesta.body.errors?.[0]?.message).toBe(MENSAJE_LOTE);
    expect(respuesta.body.errors?.[0]?.extensions?.code).toBe('BAD_REQUEST');
  });

  it('CA-3: un arreglo vacío se rechaza', async () => {
    const respuesta = await enviar([]);

    expect(respuesta.status).toBe(400);
    expect(respuesta.body.errors?.[0]?.message).toBe(MENSAJE_LOTE);
    expect(respuesta.body.errors?.[0]?.extensions?.code).toBe('BAD_REQUEST');
  });
});

describe('F3 · Falla 29: una operación por petición se acepta', () => {
  it('CA-4: una operación sola se ejecuta', async () => {
    const respuesta = await enviar({ query: 'query Salud { __typename }' });

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.data?.__typename).toBe('Query');
    expect(respuesta.body).not.toHaveProperty('errors');
  });
});

describe('F3 · Falla 29: el rechazo no expone detalle interno', () => {
  it('CA-5: sin stacktrace en el rechazo', async () => {
    const respuesta = await enviar(quinientosLogin());

    expect(Object.keys(respuesta.body.errors?.[0]?.extensions ?? {})).toEqual(['code']);
    expect(respuesta.text).not.toContain('stacktrace');
    expect(respuesta.text).not.toContain('BadRequestError');
  });
});
