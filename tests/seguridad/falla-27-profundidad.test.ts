import { describe, it, expect, afterAll } from 'vitest';

import * as db from '../../src/db';
import { agenteGraphQL, codigoDeError, ejecutar, type ResultadoGraphQL } from '../helpers/graphql';
import { cerrarBase } from '../helpers/base';

/**
 * F3 · Falla 27: consultas profundas (CA-1 a CA-8).
 * Spec: openspec/changes/f3-falla-27
 *
 * La profundidad de un campo es la cantidad de { } que lo rodean: en
 * `pedido(id: "1") { id }`, pedido está en el nivel 0 e id en el nivel 1.
 *
 * CA-4 va por HTTP con agenteGraphQL() para ver el estado 400 y usa
 * contadorConsultas de db.ts para comprobar que no se tocó la base. CA-5 y
 * CA-8 usan ejecutar() como barista; el resto, como anónimo. Las consultas que
 * se aceptan solo verifican que no haya GRAPHQL_VALIDATION_FAILED: así no
 * dependen de los datos ni del FORBIDDEN de Mesa.pedidos para el anónimo.
 */

const VALIDACION = 'GRAPHQL_VALIDATION_FAILED';

afterAll(async () => {
  await cerrarBase();
});

/** Los extensions.code de todos los errores de la respuesta. */
function codigos(r: ResultadoGraphQL<unknown>): unknown[] {
  return (r.errors ?? []).map((error) => error.extensions?.code);
}

/** Rechazo de la validación: GRAPHQL_VALIDATION_FAILED y sin data. */
function esperarRechazo(r: ResultadoGraphQL<unknown>): void {
  expect(codigoDeError(r)).toBe(VALIDACION);
  expect(r.data).toBeUndefined();
}

/**
 * Selección de `pedido` que alterna mesa y pedidos desde el nivel 1 y termina
 * con `id` en el nivel indicado: anidar(2) es `{ mesa { id } }`.
 */
function anidar(nivelDeId: number): string {
  let seleccion = '{ id }';
  for (let nivel = nivelDeId - 1; nivel >= 1; nivel--) {
    const campo = nivel % 2 === 1 ? 'mesa' : 'pedidos';
    seleccion = `{ ${campo} ${seleccion} }`;
  }
  return seleccion;
}

const SIETE_NIVELES = 'pedido(id: "1") { mesa { pedidos { mesa { pedidos { mesa { pedidos { id } } } } } } }';

describe('F3 · Falla 27: cómo se mide la profundidad', () => {
  it('CA-1: seis niveles se aceptan', async () => {
    const r = await ejecutar(
      'query Prof { pedido(id: "1") { mesa { pedidos { mesa { pedidos { mesa { id } } } } } } }'
    );

    expect(codigos(r)).not.toContain(VALIDACION);
  });

  it('CA-2: un fragmento cuenta donde se usa', async () => {
    const r = await ejecutar(`
      query Prof { pedido(id: "1") { ...Hondo } }
      fragment Hondo on Pedido { mesa { pedidos { mesa { pedidos { mesa { pedidos { id } } } } } } }
    `);

    esperarRechazo(r);
  });

  it('CA-3: un fragmento inline no agrega un nivel', async () => {
    const r = await ejecutar(
      'query Prof { pedido(id: "1") { ... on Pedido { mesa { pedidos { mesa { pedidos { mesa { id } } } } } } } }'
    );

    expect(codigos(r)).not.toContain(VALIDACION);
  });
});

describe('F3 · Falla 27: una operación de más de 6 niveles se rechaza', () => {
  it('CA-4: siete niveles se rechazan sin tocar la base', async () => {
    const agente = agenteGraphQL();
    const consulta = `query Prof { ${SIETE_NIVELES} }`;

    db.contadorConsultas.reiniciar();
    const r = await agente.consultar(consulta);
    const consultas = db.contadorConsultas.valor();

    expect(r.status).toBe(400);
    esperarRechazo(r);
    expect(consultas).toBe(0);
  });

  it('CA-5: una anidación muy honda se rechaza igual', async () => {
    const r = await ejecutar(`query Honda { pedido(id: "1") ${anidar(50)} }`, {}, { como: 'barista' });

    esperarRechazo(r);
  });

  it('CA-6: un fragmento que se usa a sí mismo no cuelga el servidor', async () => {
    const r = await ejecutar(`
      query Ciclo { pedido(id: "1") { mesa { ...Vuelta } } }
      fragment Vuelta on Mesa { pedidos { mesa { ...Vuelta } } }
    `);

    expect(codigoDeError(r)).toBe(VALIDACION);
  });
});

describe('F3 · Falla 27: el rechazo no expone detalle interno', () => {
  it('CA-7: el mensaje no refleja la operación', async () => {
    const r = await ejecutar(`query Atacante { ${SIETE_NIVELES} }`);

    const cuerpo = JSON.stringify(r);
    expect(cuerpo).not.toContain('Atacante');
    expect(cuerpo).not.toContain('exceeds');
    expect(Object.keys(r.errors?.[0]?.extensions ?? {})).toEqual(['code']);
  });
});

describe('F3 · Falla 27: las operaciones del front no se ven afectadas', () => {
  it('CA-8: la consulta de la barra pasa la validación', async () => {
    const r = await ejecutar(
      `query ColaBarra {
        pendientes: pedidos(estado: PENDIENTE) { id estado mesa { numero } items { cantidad producto { nombre } } }
      }`,
      {},
      { como: 'barista' }
    );

    expect(codigos(r)).not.toContain(VALIDACION);
  });
});
