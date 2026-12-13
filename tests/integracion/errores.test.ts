import { describe, it, expect, afterAll } from 'vitest';
import { agenteGraphQL } from '../helpers/graphql';
import { cerrarBase } from '../helpers/base';

/**
 * F3 · Errores GraphQL por HTTP (CA-6 a CA-9).
 * Spec: openspec/changes/f3-errores
 */

afterAll(cerrarBase);

describe('F3 · Errores de la petición con mensajes fijos', () => {
  it('CA-6: un documento con un string malicioso no se refleja', async () => {
    const r = await agenteGraphQL().consultar('query { "<script>alert(1)</script>" }');

    expect(r.errors?.[0]?.extensions?.code).toBe('GRAPHQL_PARSE_FAILED');
    expect(r.errors?.[0]?.message).toBe('La operación no tiene una sintaxis válida.');
    expect(r.respuesta.text).not.toContain('<script>');
  });

  it('CA-7: un campo inexistente no revela sugerencias', async () => {
    const r = await agenteGraphQL().consultar('query Prueba { productoz { id } }');

    expect(r.errors?.[0]?.extensions?.code).toBe('GRAPHQL_VALIDATION_FAILED');
    expect(r.errors?.[0]?.message).toBe('La operación no es válida para el esquema.');
    expect(r.respuesta.text).not.toContain('productoz');
    expect(r.respuesta.text).not.toContain('Did you mean');
  });

  it('CA-8: variables mal tipadas no reflejan su valor', async () => {
    const r = await agenteGraphQL().consultar(
      'query Producto($id: ID!) { producto(id: $id) { id } }',
      { id: { '<img src=x>': 1 } }
    );

    expect(r.errors?.[0]?.extensions?.code).toBe('BAD_USER_INPUT');
    expect(r.errors?.[0]?.message).toBe('Las variables de la operación no son válidas.');
    expect(r.respuesta.text).not.toContain('<img');
  });

  it('CA-9: una petición mal formada conserva su código HTTP y usa el mensaje fijo', async () => {
    const respuesta = await agenteGraphQL()
      .http.get('/graphql')
      .query({ query: 'mutation Prueba { __typename }' })
      // Pasa csrfPrevention: así el rechazo es por el método, no por CSRF.
      .set('apollo-require-preflight', 'true');

    expect(respuesta.status).toBe(405);
    expect(respuesta.body.errors?.[0]?.extensions?.code).toBe('BAD_REQUEST');
    expect(respuesta.body.errors?.[0]?.message).toBe('Solicitud inválida.');
  });
});
