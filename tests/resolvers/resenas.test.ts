import { describe, it, expect, beforeAll, afterAll } from 'vitest';

import * as db from '../../src/db';
import { ejecutar, codigoDeError } from '../helpers/graphql';
import { prepararBase, restaurarBase, cerrarBase } from '../helpers/base';

/**
 * F2 · Reseñas: Query.resenas, Mutation.crearResena y campos de Resena.
 * Spec: openspec/changes/f2-resenas (CA-1, CA-2, CA-3, CA-7 y CA-10).
 */

beforeAll(prepararBase);
afterAll(cerrarBase);

interface ResenaRespuesta {
  id: string;
  autor: string;
  texto: string;
  puntaje: number;
  creadaEn: string;
}

const RESENAS = 'query Resenas { resenas { id autor texto puntaje creadaEn } }';

const CREAR = `
  mutation CrearResena($texto: String!, $puntaje: Int!) {
    crearResena(texto: $texto, puntaje: $puntaje) { id autor texto puntaje creadaEn }
  }
`;

const FORMATO_ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{3})?Z$/;

async function cantidadDeResenas(): Promise<number> {
  const { rows } = await db.query<{ cantidad: number | string }>('SELECT COUNT(*) AS cantidad FROM comentarios');
  return Number(rows[0]?.cantidad ?? 0);
}

describe('F2 · Reseñas: listado', () => {
  it('CA-1: el listado es público, va de la más nueva a la más vieja y trae fechas ISO', async () => {
    try {
      await ejecutar(CREAR, { texto: 'Primera reseña', puntaje: 4 }, { como: 'cliente' });
      await ejecutar(CREAR, { texto: 'Segunda reseña', puntaje: 5 }, { como: 'cliente' });

      const r = await ejecutar<{ resenas: ResenaRespuesta[] }>(RESENAS);

      expect(r.errors).toBeUndefined();
      expect(r.data?.resenas.slice(0, 2).map((x) => x.texto)).toEqual(['Segunda reseña', 'Primera reseña']);
      for (const resena of r.data?.resenas ?? []) {
        expect(resena.creadaEn).toMatch(FORMATO_ISO);
      }
    } finally {
      await restaurarBase();
    }
  });

  it('CA-10: devuelve como máximo las 50 reseñas más nuevas', async () => {
    try {
      for (let i = 1; i <= 55; i += 1) {
        await db.query('INSERT INTO comentarios (autor, texto, calificacion) VALUES ($1, $2, $3)', [
          'Cliente',
          `Reseña ${i}`,
          5,
        ]);
      }

      const r = await ejecutar<{ resenas: ResenaRespuesta[] }>(RESENAS);

      expect(r.data?.resenas).toHaveLength(50);
      expect(r.data?.resenas[0]?.texto).toBe('Reseña 55');
    } finally {
      await restaurarBase();
    }
  });
});

describe('F2 · Reseñas: crear', () => {
  it('CA-2: un cliente con sesión crea una reseña firmada con su nombre', async () => {
    try {
      const r = await ejecutar<{ crearResena: ResenaRespuesta }>(
        CREAR,
        { texto: 'Muy rico', puntaje: 5 },
        { como: 'cliente' }
      );

      expect(r.errors).toBeUndefined();
      expect(r.data?.crearResena).toMatchObject({ autor: 'Cliente', texto: 'Muy rico', puntaje: 5 });
      expect(r.data?.crearResena.creadaEn).toMatch(FORMATO_ISO);

      const listado = await ejecutar<{ resenas: ResenaRespuesta[] }>(RESENAS);
      expect(listado.data?.resenas[0]?.id).toBe(r.data?.crearResena.id);
    } finally {
      await restaurarBase();
    }
  });

  it('CA-3: sin sesión se rechaza con UNAUTHENTICATED y no se crea nada', async () => {
    const antes = await cantidadDeResenas();

    const r = await ejecutar(CREAR, { texto: 'Anónima', puntaje: 3 });

    expect(codigoDeError(r)).toBe('UNAUTHENTICATED');
    expect(await cantidadDeResenas()).toBe(antes);
  });

  it('CA-7: el autor no se puede elegir', async () => {
    const r = await ejecutar(
      'mutation { crearResena(texto: "Hola", puntaje: 5, autor: "Otro") { id } }',
      {},
      { como: 'cliente' }
    );

    expect(codigoDeError(r)).toBe('GRAPHQL_VALIDATION_FAILED');
  });
});
