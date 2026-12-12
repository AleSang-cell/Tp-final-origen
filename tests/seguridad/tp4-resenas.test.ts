import { describe, it, expect, beforeAll, afterAll } from 'vitest';

import { ejecutar, codigoDeError } from '../helpers/graphql';
import { prepararBase, restaurarBase, cerrarBase } from '../helpers/base';

/**
 * F2 · Seguridad de las reseñas: el HTML se guarda como dato y los errores no
 * reflejan el texto (XSS almacenado y reflejado del TP4).
 * Spec: openspec/changes/f2-resenas (CA-8 y CA-9).
 */

beforeAll(prepararBase);
afterAll(cerrarBase);

const CREAR = `
  mutation CrearResena($texto: String!, $puntaje: Int!) {
    crearResena(texto: $texto, puntaje: $puntaje) { id texto }
  }
`;

describe('F2 · Seguridad de las reseñas', () => {
  it('CA-8: un texto con HTML se guarda y se devuelve igual, como dato', async () => {
    const texto = '<img src=x onerror=alert(1)>';
    try {
      await ejecutar(CREAR, { texto, puntaje: 5 }, { como: 'cliente' });

      const r = await ejecutar<{ resenas: { texto: string }[] }>('query { resenas { texto } }');

      expect(r.data?.resenas[0]?.texto).toBe(texto);
    } finally {
      await restaurarBase();
    }
  });

  it('CA-9: el mensaje de error no refleja el texto enviado', async () => {
    const texto = `<script>alert(1)</script>${'a'.repeat(500)}`;

    const r = await ejecutar(CREAR, { texto, puntaje: 5 }, { como: 'cliente' });

    expect(codigoDeError(r)).toBe('BAD_USER_INPUT');
    expect(r.errors?.[0]?.message).not.toContain('<script>');
  });
});
