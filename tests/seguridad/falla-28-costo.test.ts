import { describe, it, expect, afterAll } from 'vitest';

import * as db from '../../src/db';
import { agenteGraphQL, codigoDeError, ejecutar, type ResultadoGraphQL } from '../helpers/graphql';
import { cerrarBase } from '../helpers/base';

/**
 * F3 · Falla 28: consultas costosas (CA-8 a CA-13).
 * Spec: openspec/changes/f3-falla-28
 *
 * CA-8 y CA-10 van por HTTP con agenteGraphQL(): CA-8 mira el estado 400 y usa
 * contadorConsultas de db.ts para comprobar que no se tocó la base. El resto
 * usa ejecutar() como barista. Las operaciones que se aceptan solo verifican
 * que no haya TOO_MANY_REQUESTS: así no dependen de los resolvers de pedidos.
 */

const DEMASIADO = 'TOO_MANY_REQUESTS';
const MENSAJE = 'La operación es demasiado costosa.';

/** Costo 152 600: 50 pedidos × 50 pedidos de su mesa × 20 ítems. */
const CARA = 'query Caro { pedidos { mesa { pedidos { items { producto { nombre } } } } } }';

const CAMPOS_PEDIDO = 'id estado creadoEn mesa { numero } items { cantidad producto { nombre } }';

afterAll(async () => {
  await cerrarBase();
});

/** Los extensions.code de todos los errores de la respuesta. */
function codigos(r: ResultadoGraphQL<unknown>): unknown[] {
  return (r.errors ?? []).map((error) => error.extensions?.code);
}

/** Rechazo del tope: un único error, con el código y el mensaje fijo, sin data. */
function esperarRechazo(r: ResultadoGraphQL<unknown>): void {
  expect(r.errors).toHaveLength(1);
  expect(codigoDeError(r)).toBe(DEMASIADO);
  expect(r.errors?.[0]?.message).toBe(MENSAJE);
  expect(r.data).toBeUndefined();
}

describe('F3 · Falla 28: una operación de costo mayor a 15 000 se rechaza', () => {
  it('CA-8: una lista dentro de otra se rechaza sin tocar la base', async () => {
    const agente = agenteGraphQL();

    db.contadorConsultas.reiniciar();
    const r = await agente.consultar(CARA);
    const consultas = db.contadorConsultas.valor();

    expect(r.status).toBe(400);
    esperarRechazo(r);
    expect(consultas).toBe(0);
  });

  it('CA-9: muchas listas completas con alias se rechazan', async () => {
    const r = await ejecutar(
      `query A { a: pedidos { ...P } b: pedidos { ...P } c: pedidos { ...P } d: pedidos { ...P } }
      fragment P on Pedido { ${CAMPOS_PEDIDO} }`,
      {},
      { como: 'barista' }
    );

    esperarRechazo(r);
  });

  it('CA-10: el mensaje no expone el cálculo', async () => {
    const agente = agenteGraphQL();

    const r = await agente.consultar(CARA);

    esperarRechazo(r);
    const cuerpo = r.respuesta.text;
    for (const dato of ['152600', '15000', 'pedidos', 'mesa', 'items', 'producto', 'nombre']) {
      expect(cuerpo).not.toContain(dato);
    }
    expect(Object.keys(r.errors?.[0]?.extensions ?? {})).toEqual(['code']);
  });
});

describe('F3 · Falla 28: una operación de costo de hasta 15 000 se acepta', () => {
  it('CA-11: la consulta de la barra no se rechaza', async () => {
    const r = await ejecutar(
      `query ColaBarra {
        pendientes: pedidos(estado: PENDIENTE) { ${CAMPOS_PEDIDO} }
        enPreparacion: pedidos(estado: EN_PREPARACION) { ${CAMPOS_PEDIDO} }
      }`,
      {},
      { como: 'barista' }
    );

    expect(codigos(r)).not.toContain(DEMASIADO);
  });

  it('CA-12: paginar hace entrar una operación que sin limite se rechaza', async () => {
    const r = await ejecutar(
      `query A($l: Int) {
        a: pedidos(limite: $l) { ...P }
        b: pedidos(limite: $l) { ...P }
        c: pedidos(limite: $l) { ...P }
        d: pedidos(limite: $l) { ...P }
      }
      fragment P on Pedido { ${CAMPOS_PEDIDO} }`,
      { l: 5 },
      { como: 'barista' }
    );

    expect(codigos(r)).not.toContain(DEMASIADO);
  });

  it('CA-13: un limite fuera de rango sigue llegando al resolver', async () => {
    const r = await ejecutar('query P { pedidos(limite: 51) { id } }', {}, { como: 'barista' });

    expect(codigos(r)).not.toContain(DEMASIADO);
  });
});
