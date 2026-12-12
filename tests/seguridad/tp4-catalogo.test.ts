import { describe, it, expect, beforeAll, afterAll } from 'vitest';

import { ejecutar, codigoDeError } from '../helpers/graphql';
import { prepararBase, cerrarBase } from '../helpers/base';

/**
 * F2 · Seguridad del catálogo en GraphQL (falla 2 del TP4 y mensajes sin eco).
 * Spec: openspec/changes/f2-catalogo (CA-19 y CA-20).
 */

beforeAll(prepararBase);
afterAll(cerrarBase);

const MENU = `
  query Menu($filtro: FiltroProductos) {
    productos(filtro: $filtro) { id nombre }
  }
`;

describe('F2 · Seguridad del catálogo', () => {
  it('CA-19: una inyección SQL por el texto no amplía los resultados', async () => {
    const r = await ejecutar<{ productos: { id: string }[] }>(MENU, {
      filtro: { texto: "' OR '1'='1" },
    });

    expect(r.errors).toBeUndefined();
    expect(r.data?.productos).toEqual([]);
  });

  it('CA-20: una inyección SQL por el origen se rechaza sin reflejar la entrada', async () => {
    const origen = "Colombia' OR '1'='1";

    const r = await ejecutar(MENU, { filtro: { origen } });

    expect(codigoDeError(r)).toBe('BAD_USER_INPUT');
    expect(r.errors?.[0]?.message).not.toContain(origen);
    expect(r.errors?.[0]?.message).not.toContain("OR '1'='1");
  });
});
