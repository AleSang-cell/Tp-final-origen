import { describe, it, expect, afterAll } from 'vitest';
import { gzipSync } from 'node:zlib';

import { agenteGraphQL } from '../helpers/graphql';
import { cerrarBase } from '../helpers/base';

/**
 * F3 · Falla 32: tamaño del cuerpo de /graphql (CA-1 a CA-8).
 * Spec: openspec/changes/f3-falla-32
 *
 * Los cuerpos se arman con `query Salud { __typename }` seguida de un
 * comentario GraphQL (`# xxx…`), así el tamaño no depende del esquema.
 * Se mandan como texto ya serializado, para controlar el tamaño exacto.
 */

afterAll(cerrarBase);

const KB = 1024;
const MENSAJE_LIMITE = 'La petición supera el tamaño máximo de 100 KB.';
const MENSAJE_JSON_INVALIDO = 'El cuerpo de la petición no es un JSON válido.';
const SALUD = 'query Salud { __typename }';

/** JSON de `{ query }` con la operación Salud y un comentario que lo lleva a `bytes` bytes. */
function cuerpoDe(bytes: number): string {
  const base = JSON.stringify({ query: `${SALUD}\n# ` });
  const cuerpo = JSON.stringify({ query: `${SALUD}\n# ${'x'.repeat(bytes - base.length)}` });
  if (Buffer.byteLength(cuerpo) !== bytes) {
    throw new Error(`El cuerpo mide ${Buffer.byteLength(cuerpo)} bytes y no ${bytes}`);
  }
  return cuerpo;
}

/** POST /graphql con un cuerpo de texto tal cual, como JSON. */
function enviarTexto(cuerpo: string) {
  return agenteGraphQL().http.post('/graphql').set('Content-Type', 'application/json').send(cuerpo);
}

describe('F3 · Falla 32: un cuerpo de más de 100 KB se rechaza', () => {
  it('CA-1: un documento de 200 KB se rechaza con 413', async () => {
    const respuesta = await enviarTexto(cuerpoDe(200 * KB));

    expect(respuesta.status).toBe(413);
    expect(respuesta.body.errors).toHaveLength(1);
    expect(respuesta.body.errors?.[0]?.message).toBe(MENSAJE_LIMITE);
    expect(respuesta.body.errors?.[0]?.extensions?.code).toBe('BAD_REQUEST');
    expect(respuesta.body).not.toHaveProperty('data');
  });

  it('CA-2: un documento de 5 MB se rechaza con 413', async () => {
    const respuesta = await enviarTexto(cuerpoDe(5 * KB * KB));

    expect(respuesta.status).toBe(413);
    expect(respuesta.body.errors?.[0]?.extensions?.code).toBe('BAD_REQUEST');
  });

  it('CA-3: un cuerpo gzip de menos de 1 KB que se expande a 200 KB se rechaza con 413', async () => {
    const comprimido = gzipSync(cuerpoDe(200 * KB));
    expect(comprimido.length).toBeLessThan(KB);

    // serialize deja el Buffer tal cual: si Supertest lo pasara a JSON, el
    // descompresor fallaría y la respuesta sería un 400 que no prueba nada.
    const respuesta = await agenteGraphQL()
      .http.post('/graphql')
      .set('Content-Type', 'application/json')
      .set('Content-Encoding', 'gzip')
      .serialize((cuerpo) => cuerpo)
      .send(comprimido);

    expect(respuesta.status).toBe(413);
    expect(respuesta.body.errors?.[0]?.message).toBe(MENSAJE_LIMITE);
    expect(respuesta.body.errors?.[0]?.extensions?.code).toBe('BAD_REQUEST');
  });
});

describe('F3 · Falla 32: un cuerpo dentro del límite se atiende', () => {
  it('CA-4: un documento de 90 KB se ejecuta', async () => {
    const respuesta = await enviarTexto(cuerpoDe(90 * KB));

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.data?.__typename).toBe('Query');
  });

  it('CA-5: el servidor sigue respondiendo después de un rechazo de 5 MB', async () => {
    const agente = agenteGraphQL();
    const rechazo = await agente.http
      .post('/graphql')
      .set('Content-Type', 'application/json')
      .send(cuerpoDe(5 * KB * KB));
    expect(rechazo.status).toBe(413);

    const r = await agente.consultar<{ __typename: string }>(SALUD);

    expect(r.status).toBe(200);
    expect(r.data?.__typename).toBe('Query');
  });
});

describe('F3 · Falla 32: los cuerpos ilegibles se responden con formato GraphQL', () => {
  it('CA-6: un JSON mal formado se rechaza con 400 y formato GraphQL', async () => {
    const respuesta = await enviarTexto('{"query": ');

    expect(respuesta.status).toBe(400);
    expect(respuesta.body.errors?.[0]?.message).toBe(MENSAJE_JSON_INVALIDO);
    expect(respuesta.body.errors?.[0]?.extensions?.code).toBe('BAD_REQUEST');
  });

  it('CA-7: una codificación no soportada se rechaza con 415 y formato GraphQL', async () => {
    const respuesta = await agenteGraphQL()
      .http.post('/graphql')
      .set('Content-Type', 'application/json')
      .set('Content-Encoding', 'br')
      .send(JSON.stringify({ query: SALUD }));

    expect(respuesta.status).toBe(415);
    expect(respuesta.body.errors?.[0]?.message).toBe('Solicitud inválida.');
    expect(respuesta.body.errors?.[0]?.extensions?.code).toBe('BAD_REQUEST');
  });
});

describe('F3 · Falla 32: los rechazos del cuerpo no exponen detalle interno', () => {
  it('CA-8: ni nombres internos ni eco del cuerpo en los rechazos de CA-1 y CA-6', async () => {
    const rechazos = [await enviarTexto(cuerpoDe(200 * KB)), await enviarTexto('{"query": ')];

    for (const respuesta of rechazos) {
      for (const prohibido of ['PayloadTooLargeError', 'entity.too.large', 'SyntaxError', '102400', '{"query":']) {
        expect(respuesta.text).not.toContain(prohibido);
      }
      expect(Object.keys(respuesta.body.errors?.[0]?.extensions ?? {})).toEqual(['code']);
    }
  });
});
