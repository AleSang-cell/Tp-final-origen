import { describe, it, expect } from 'vitest';

import { quitarSugerencias } from '../../src/graphql/seguridad';

/**
 * F3 · Falla 31: limpieza de sugerencias en mensajes de error (CA-9 a CA-11).
 * Spec: openspec/changes/f3-falla-31
 */

describe('F3 · Falla 31: quitarSugerencias solo quita la sugerencia', () => {
  it('CA-9: se quita una sugerencia simple', () => {
    const mensaje = 'Cannot query field "cambiarRo" on type "Mutation". Did you mean "cambiarRol"?';

    expect(quitarSugerencias(mensaje)).toBe('Cannot query field "cambiarRo" on type "Mutation".');
  });

  it('CA-10: se quitan varias sugerencias juntas', () => {
    const mensaje =
      'Cannot query field "pedido" on type "Query". Did you mean "pedidos", "producto", or "productos"?';

    expect(quitarSugerencias(mensaje)).toBe('Cannot query field "pedido" on type "Query".');
  });

  it('CA-11: un mensaje sin sugerencia queda igual', () => {
    const mensaje = 'La cantidad debe estar entre 1 y 20';

    expect(quitarSugerencias(mensaje)).toBe('La cantidad debe estar entre 1 y 20');
  });
});
