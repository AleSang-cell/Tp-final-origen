import { describe, it, expect, afterAll } from 'vitest';
import type { ApolloServer } from '@apollo/server';

import { crearServidorApollo } from '../../src/graphql/servidor';
import type { Contexto } from '../../src/graphql/contexto';
import { contextoDePrueba, type ResultadoGraphQL } from '../helpers/graphql';
import { cerrarBase } from '../helpers/base';

/**
 * F3 · Falla 31: mensajes de error sin sugerencias del esquema (CA-1 a CA-8).
 * Spec: openspec/changes/f3-falla-31
 *
 * El servidor se crea para un entorno dado ('production' o 'development')
 * sin tocar process.env.NODE_ENV. Se verifican el código de cada error y que
 * ningún message contenga «Did you mean» ni el nombre que se habría sugerido.
 */

type Entorno = 'production' | 'development';

const servidores: ApolloServer<Contexto>[] = [];

afterAll(async () => {
  await Promise.all(servidores.map((servidor) => servidor.stop()));
  await cerrarBase();
});

/** Ejecuta una operación, sin HTTP y sin sesión, contra el servidor creado para un entorno. */
async function ejecutarEn(
  entorno: Entorno,
  operacion: string,
  variables?: Record<string, unknown>
): Promise<ResultadoGraphQL<unknown>> {
  const servidor = crearServidorApollo(entorno);
  servidores.push(servidor);
  const respuesta = await servidor.executeOperation(
    { query: operacion, variables },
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

/** Verifica que haya errores, todos con el código esperado y sin sugerir el nombre. */
function esperarSinSugerencia(r: ResultadoGraphQL<unknown>, codigo: string, sugerido: string): void {
  const errores = r.errors ?? [];
  expect(errores.length).toBeGreaterThan(0);
  for (const error of errores) {
    expect(error.extensions?.code).toBe(codigo);
    expect(error.message).not.toContain('Did you mean');
    expect(error.message).not.toContain(sugerido);
  }
}

const CAMPO_MAL_ESCRITO = 'mutation Rol { cambiarRo(usuarioId: "1", rol: ADMIN) { id } }';

describe('F3 · Falla 31: errores de validación sin sugerencias en producción', () => {
  it('CA-1: un campo mal escrito no sugiere la mutación', async () => {
    const r = await ejecutarEn('production', CAMPO_MAL_ESCRITO);

    esperarSinSugerencia(r, 'GRAPHQL_VALIDATION_FAILED', 'cambiarRol');
  });

  it('CA-2: un argumento mal escrito no sugiere el correcto', async () => {
    const r = await ejecutarEn('production', 'query Cola { pedidos(estad: PENDIENTE) { id } }');

    esperarSinSugerencia(r, 'GRAPHQL_VALIDATION_FAILED', '"estado"');
  });

  it('CA-3: un valor de enum literal mal escrito no sugiere el correcto', async () => {
    const r = await ejecutarEn('production', 'query Cola { pedidos(estado: PENDIENT) { id } }');

    esperarSinSugerencia(r, 'GRAPHQL_VALIDATION_FAILED', 'PENDIENTE');
  });

  it('CA-4: un campo de input literal mal escrito no sugiere el correcto', async () => {
    const r = await ejecutarEn('production', 'mutation Pedir { crearPedido(input: { mesaI: 4, items: [] }) { id } }');

    esperarSinSugerencia(r, 'GRAPHQL_VALIDATION_FAILED', 'mesaId');
  });

  it('CA-5: un tipo de variable mal escrito no sugiere el correcto', async () => {
    const r = await ejecutarEn('production', 'query Cola($e: EstadoPedid) { pedidos(estado: $e) { id } }');

    esperarSinSugerencia(r, 'GRAPHQL_VALIDATION_FAILED', 'EstadoPedido');
  });
});

describe('F3 · Falla 31: errores de variables sin sugerencias en producción', () => {
  it('CA-6: un valor de enum en variables no sugiere el correcto', async () => {
    const r = await ejecutarEn('production', 'query Cola($e: EstadoPedido) { pedidos(estado: $e) { id } }', {
      e: 'PENDIENT',
    });

    esperarSinSugerencia(r, 'BAD_USER_INPUT', 'PENDIENTE');
  });

  it('CA-7: un campo de input en variables no sugiere el correcto', async () => {
    const r = await ejecutarEn('production', 'mutation Pedir($i: NuevoPedidoInput!) { crearPedido(input: $i) { id } }', {
      i: { mesaI: 4, items: [] },
    });

    esperarSinSugerencia(r, 'BAD_USER_INPUT', 'mesaId');
  });
});

describe('F3 · Falla 31: tampoco hay sugerencias en desarrollo', () => {
  it('CA-8: en desarrollo un campo mal escrito no sugiere la mutación', async () => {
    const r = await ejecutarEn('development', CAMPO_MAL_ESCRITO);

    esperarSinSugerencia(r, 'GRAPHQL_VALIDATION_FAILED', 'cambiarRol');
  });
});
