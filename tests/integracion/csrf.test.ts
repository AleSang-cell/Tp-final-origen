import { describe, it, expect, afterAll } from 'vitest';
import type { Server } from 'http';
import request from 'supertest';

import app from '../../src/app';
import { agenteGraphQL } from '../helpers/graphql';
import { cerrarBase } from '../helpers/base';

/**
 * F3 · CSRF en GraphQL (CA-1 a CA-10).
 * Spec: openspec/changes/f3-csrf
 *
 * Las cabeceras de cada caso se arman a mano. Se verifican el HTTP,
 * extensions.code y la ausencia de data, nunca el texto de Apollo.
 */

afterAll(cerrarBase);

const MUTACION = 'mutation Salir { logout }';
const CONSULTA = 'query Salud { __typename }';
const ORIGEN_AJENO = 'https://sitio-malicioso.example';

describe('F3 · Las peticiones simples se rechazan antes de ejecutarse', () => {
  it('CA-1: una mutación enviada como text/plain se rechaza', async () => {
    const respuesta = await agenteGraphQL()
      .http.post('/graphql')
      .set('Content-Type', 'text/plain')
      .send(JSON.stringify({ query: MUTACION }));

    expect(respuesta.status).toBe(400);
    expect(respuesta.body.errors?.[0]?.extensions?.code).toBe('BAD_REQUEST');
    expect(respuesta.body).not.toHaveProperty('data');
  });

  it('CA-2: una mutación enviada como formulario se rechaza', async () => {
    const respuesta = await agenteGraphQL()
      .http.post('/graphql')
      .set('Content-Type', 'application/x-www-form-urlencoded')
      .send(`query=${encodeURIComponent(MUTACION)}`);

    expect(respuesta.status).toBe(400);
    expect(respuesta.body.errors?.[0]?.extensions?.code).toBe('BAD_REQUEST');
    expect(respuesta.body).not.toHaveProperty('data');
  });

  it('CA-3: una mutación enviada como multipart se rechaza', async () => {
    // .field() hace que Supertest envíe multipart/form-data.
    const respuesta = await agenteGraphQL().http.post('/graphql').field('query', MUTACION);

    expect(respuesta.status).toBe(400);
    expect(respuesta.body.errors?.[0]?.extensions?.code).toBe('BAD_REQUEST');
    expect(respuesta.body).not.toHaveProperty('data');
  });

  it('CA-4: un GET sin cabecera propia se rechaza', async () => {
    const respuesta = await agenteGraphQL().http.get('/graphql').query({ query: '{__typename}' });

    expect(respuesta.status).toBe(400);
    expect(respuesta.body.errors?.[0]?.extensions?.code).toBe('BAD_REQUEST');
    expect(respuesta.body).not.toHaveProperty('data');
  });
});

describe('F3 · Las peticiones del propio sitio se aceptan', () => {
  it('CA-5: el POST con JSON del front, sin Origin, se acepta', async () => {
    const respuesta = await agenteGraphQL()
      .http.post('/graphql')
      .set('Content-Type', 'application/json')
      .send({ query: CONSULTA });

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.data?.__typename).toBe('Query');
    expect(respuesta.body).not.toHaveProperty('errors');
  });

  it('CA-6: un POST con JSON del mismo origen se acepta', async () => {
    // Se levanta el servidor a mano para conocer el puerto: Supertest lo elige
    // recién al enviar, y el Host que manda es 127.0.0.1:<puerto>.
    const servidor = await new Promise<Server>((resolve) => {
      const enEscucha = app.listen(0, '127.0.0.1', () => resolve(enEscucha));
    });

    try {
      const direccion = servidor.address();
      if (direccion === null || typeof direccion === 'string') {
        throw new Error('El servidor de prueba no tiene una dirección TCP');
      }
      const host = `127.0.0.1:${direccion.port}`;

      const respuesta = await request(servidor)
        .post('/graphql')
        .set('Content-Type', 'application/json')
        .set('Origin', `http://${host}`)
        .send({ query: CONSULTA });

      expect(respuesta.status).toBe(200);
      expect(respuesta.body.data?.__typename).toBe('Query');
    } finally {
      await new Promise<void>((resolve) => servidor.close(() => resolve()));
    }
  });

  it('CA-7: un GET de consulta con cabecera propia se acepta', async () => {
    const respuesta = await agenteGraphQL()
      .http.get('/graphql')
      .query({ query: '{__typename}' })
      .set('apollo-require-preflight', 'true');

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.data?.__typename).toBe('Query');
  });
});

describe('F3 · Un Origin de otro sitio se rechaza', () => {
  it('CA-8: un POST con JSON desde otro sitio se rechaza', async () => {
    const respuesta = await agenteGraphQL()
      .http.post('/graphql')
      .set('Content-Type', 'application/json')
      .set('Origin', ORIGEN_AJENO)
      .send({ query: MUTACION });

    expect(respuesta.status).toBe(403);
    expect(respuesta.body.errors).toHaveLength(1);
    expect(respuesta.body.errors?.[0]?.message).toBe('Origen no permitido.');
    expect(respuesta.body.errors?.[0]?.extensions?.code).toBe('FORBIDDEN');
    expect(respuesta.body).not.toHaveProperty('data');
  });

  it('CA-9: un Origin null se rechaza', async () => {
    const respuesta = await agenteGraphQL()
      .http.post('/graphql')
      .set('Content-Type', 'application/json')
      .set('Origin', 'null')
      .send({ query: MUTACION });

    expect(respuesta.status).toBe(403);
    expect(respuesta.body.errors?.[0]?.extensions?.code).toBe('FORBIDDEN');
  });
});

describe('F3 · El endpoint no habilita CORS para otros orígenes', () => {
  it('CA-10: el preflight desde otro sitio no recibe permiso', async () => {
    const respuesta = await agenteGraphQL()
      .http.options('/graphql')
      .set('Origin', ORIGEN_AJENO)
      .set('Access-Control-Request-Method', 'POST')
      .set('Access-Control-Request-Headers', 'content-type');

    expect(respuesta.headers).not.toHaveProperty('access-control-allow-origin');
  });
});
