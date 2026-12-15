import { describe, it, expect, afterAll, afterEach, vi } from 'vitest';

import * as usuarios from '../../src/services/usuarios.service';
import { agenteGraphQL, codigoDeError, ejecutar, type ResultadoGraphQL } from '../helpers/graphql';
import { cerrarBase } from '../helpers/base';

/**
 * F3 · Falla 26: abuso de alias (CA-1 a CA-9).
 * Spec: openspec/changes/f3-falla-26
 *
 * CA-1 va por HTTP con agenteGraphQL() para ver el estado 400, y espía
 * autenticar() para comprobar que ningún login se ejecutó. CA-8 usa el agente
 * de Supertest porque necesita mandar operationName. El resto usa ejecutar().
 */

const MENSAJE = 'La operación tiene demasiados alias.';

afterEach(() => {
  vi.restoreAllMocks();
});

afterAll(async () => {
  await cerrarBase();
});

/** `p1: campo p2: campo … pN: campo`, para armar operaciones con N alias. */
function alias(prefijo: string, cantidad: number, campo: string): string {
  return Array.from({ length: cantidad }, (_, i) => `${prefijo}${i + 1}: ${campo}`).join(' ');
}

const LOGIN = 'login(usuario: "valentina", contrasena: "x") { id }';

/** Rechazo del tope: un único error, con el código y el mensaje fijo, sin data. */
function esperarRechazo(r: ResultadoGraphQL<unknown>): void {
  expect(r.errors).toHaveLength(1);
  expect(codigoDeError(r)).toBe('TOO_MANY_REQUESTS');
  expect(r.errors?.[0]?.message).toBe(MENSAJE);
  expect(r.data).toBeUndefined();
}

describe('F3 · Falla 26: una operación con más de 10 alias se rechaza', () => {
  it('CA-1: cien login con alias se rechazan sin ejecutarse', async () => {
    const espia = vi.spyOn(usuarios, 'autenticar');
    const agente = agenteGraphQL();

    const r = await agente.consultar(`mutation Entrar { ${alias('l', 100, LOGIN)} }`);

    expect(r.status).toBe(400);
    esperarRechazo(r);
    expect(espia).not.toHaveBeenCalled();
  });

  it('CA-2: once alias se rechazan', async () => {
    const r = await ejecutar(`query Muchos { ${alias('a', 11, '__typename')} }`);

    esperarRechazo(r);
  });

  it('CA-3: los alias escondidos en un fragmento también cuentan', async () => {
    const r = await ejecutar(`
      mutation Entrar { ...Intentos ...Intentos2 }
      fragment Intentos on Mutation { ${alias('l', 6, LOGIN)} }
      fragment Intentos2 on Mutation { ${alias('m', 6, LOGIN)} }
    `);

    esperarRechazo(r);
  });

  it('CA-4: los alias de un fragmento inline cuentan', async () => {
    const r = await ejecutar(`query Muchos { ... on Query { ${alias('a', 11, '__typename')} } }`);

    esperarRechazo(r);
  });

  it('CA-5: los alias anidados en un subcampo también cuentan', async () => {
    const r = await ejecutar(`query Muchos { producto(id: "1") { ${alias('a', 11, 'nombre')} } }`);

    esperarRechazo(r);
  });
});

describe('F3 · Falla 26: una operación con hasta 10 alias se acepta', () => {
  it('CA-6: diez alias se aceptan', async () => {
    const r = await ejecutar<Record<string, string>>(`query Diez { ${alias('a', 10, '__typename')} }`);

    expect(r.errors).toBeUndefined();
    expect(Object.keys(r.data ?? {})).toHaveLength(10);
    for (let i = 1; i <= 10; i++) expect(r.data?.[`a${i}`]).toBe('Query');
  });

  it('CA-7: la consulta de la barra no se rechaza', async () => {
    const r = await ejecutar(
      `query ColaBarra {
        pendientes: pedidos(estado: PENDIENTE) { id }
        enPreparacion: pedidos(estado: EN_PREPARACION) { id }
      }`,
      {},
      { como: 'barista' }
    );

    const codigos = (r.errors ?? []).map((error) => error.extensions?.code);
    expect(codigos).not.toContain('TOO_MANY_REQUESTS');
  });

  it('CA-8: solo cuenta la operación que se ejecuta', async () => {
    const agente = agenteGraphQL();

    const respuesta = await agente.http
      .post('/graphql')
      .set('Content-Type', 'application/json')
      .send({
        query: `query Una { ${alias('a', 8, '__typename')} } query Otra { ${alias('b', 8, '__typename')} }`,
        operationName: 'Una',
      });

    const cuerpo = respuesta.body as ResultadoGraphQL<Record<string, string>>;
    expect(cuerpo.errors).toBeUndefined();
    expect(Object.keys(cuerpo.data ?? {})).toHaveLength(8);
    expect(cuerpo.data?.a1).toBe('Query');
  });
});

describe('F3 · Falla 26: el rechazo no expone detalle interno', () => {
  it('CA-9: el mensaje no refleja la entrada', async () => {
    const r = await ejecutar(`query Muchos { ${alias('xss', 11, '__typename')} }`);

    const cuerpo = JSON.stringify(r);
    expect(cuerpo).not.toContain('xss');
    expect(cuerpo).not.toContain('__typename');
    expect(Object.keys(r.errors?.[0]?.extensions ?? {})).toEqual(['code']);
  });
});
