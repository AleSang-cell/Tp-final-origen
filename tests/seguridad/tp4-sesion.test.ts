import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest';

import { USUARIOS_INICIALES } from '../../src/inicializar';
import { reiniciarIntentos } from '../../src/services/intentos.service';
import { ejecutar, codigoDeError } from '../helpers/graphql';
import { prepararBase, cerrarBase } from '../helpers/base';

/**
 * F2 · Seguridad de la sesión en GraphQL: mensajes sin eco y límite de intentos
 * por cada login ejecutado (falla 12 del TP4, complementa la falla 26).
 * Spec: openspec/changes/f2-sesion (CA-5, CA-6 y CA-7).
 */

beforeAll(prepararBase);
beforeEach(reiniciarIntentos);
afterAll(cerrarBase);

const LOGIN = `
  mutation Login($usuario: String!, $contrasena: String!) {
    login(usuario: $usuario, contrasena: $contrasena) { id }
  }
`;

const LOGIN_CON_ALIAS = `
  mutation LoginConAlias($usuario: String!, $c1: String!, $c2: String!) {
    a1: login(usuario: $usuario, contrasena: $c1) { id }
    a2: login(usuario: $usuario, contrasena: $c2) { id }
  }
`;

const valentina = USUARIOS_INICIALES.find((u) => u.username === 'valentina');
if (!valentina) throw new Error('Falta el usuario de prueba valentina');

describe('F2 · Seguridad de la sesión', () => {
  it('CA-5: el mensaje de error no refleja el usuario enviado', async () => {
    const r = await ejecutar(LOGIN, { usuario: '<script>alert(1)</script>', contrasena: 'x' });

    expect(codigoDeError(r)).toBe('UNAUTHENTICATED');
    expect(r.errors?.[0]?.message).not.toContain('<script>');
    expect(r.errors?.[0]?.message).not.toContain('alert');
  });

  it('CA-6: después de 5 fallos, la cuenta se bloquea aunque la contraseña sea correcta', async () => {
    for (let i = 0; i < 5; i += 1) {
      const fallo = await ejecutar(LOGIN, { usuario: 'valentina', contrasena: `mala-${i}` });
      expect(codigoDeError(fallo)).toBe('UNAUTHENTICATED');
    }

    const r = await ejecutar(LOGIN, { usuario: 'valentina', contrasena: valentina.password });

    expect(codigoDeError(r)).toBe('TOO_MANY_REQUESTS');
    expect(r.errors?.[0]?.message).toBe('Demasiados intentos. Probá de nuevo más tarde.');
  });

  it('CA-7: con alias, cada login ejecutado cuenta y la mutación se corta en el primer error', async () => {
    for (let i = 0; i < 5; i += 1) {
      const r = await ejecutar(LOGIN_CON_ALIAS, {
        usuario: 'valentina',
        c1: `mala-a-${i}`,
        c2: `mala-b-${i}`,
      });

      expect(r.errors).toHaveLength(1);
      expect(codigoDeError(r)).toBe('UNAUTHENTICATED');
      expect(r.errors?.[0]?.path).toEqual(['a1']);
    }

    const siguiente = await ejecutar(LOGIN, { usuario: 'valentina', contrasena: valentina.password });

    expect(codigoDeError(siguiente)).toBe('TOO_MANY_REQUESTS');
  });
});
