import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest';

import { USUARIOS_INICIALES } from '../../src/inicializar';
import { reiniciarIntentos } from '../../src/services/intentos.service';
import { ejecutar, codigoDeError } from '../helpers/graphql';
import { prepararBase, cerrarBase } from '../helpers/base';

/**
 * F2 · Sesión: login, yo y el tipo Usuario (nivel resolvers).
 * Spec: openspec/changes/f2-sesion (CA-2 a CA-4, CA-8 y CA-11 a CA-13).
 */

beforeAll(prepararBase);
beforeEach(reiniciarIntentos);
afterAll(cerrarBase);

const LOGIN = `
  mutation Login($usuario: String!, $contrasena: String!) {
    login(usuario: $usuario, contrasena: $contrasena) { id usuario rol }
  }
`;

const YO = 'query Yo { yo { usuario rol } }';

interface UsuarioRespuesta {
  id: string;
  usuario: string;
  rol: string;
}

function contrasenaDe(username: string): string {
  const usuario = USUARIOS_INICIALES.find((u) => u.username === username);
  if (!usuario) throw new Error(`No existe el usuario de prueba "${username}"`);
  return usuario.password;
}

function login(usuario: string, contrasena: string) {
  return ejecutar<{ login: UsuarioRespuesta }>(LOGIN, { usuario, contrasena });
}

describe('F2 · Sesión: login', () => {
  it('CA-2: una contraseña incorrecta se rechaza con UNAUTHENTICATED', async () => {
    const r = await login('valentina', 'contraseña-equivocada');

    expect(codigoDeError(r)).toBe('UNAUTHENTICATED');
    expect(r.errors?.[0]?.message).toBe('Usuario o contraseña incorrectos.');
  });

  it('CA-3: un usuario inexistente recibe el mismo error y el mismo mensaje', async () => {
    const r = await login('no-existe', 'cualquier-cosa');

    expect(codigoDeError(r)).toBe('UNAUTHENTICATED');
    expect(r.errors?.[0]?.message).toBe('Usuario o contraseña incorrectos.');
  });

  it('CA-4: si falta el usuario o la contraseña se responde BAD_USER_INPUT', async () => {
    for (const [usuario, contrasena] of [
      ['', 'algo'],
      ['   ', 'algo'],
      ['valentina', ''],
    ]) {
      const r = await login(usuario, contrasena);

      expect(codigoDeError(r)).toBe('BAD_USER_INPUT');
      expect(r.errors?.[0]?.message).toBe('Falta usuario o contraseña.');
    }
  });

  it('CA-8: diez logins correctos seguidos no se bloquean', async () => {
    for (let i = 0; i < 10; i += 1) {
      const r = await login('valentina', contrasenaDe('valentina'));

      expect(r.errors).toBeUndefined();
      expect(r.data?.login).toMatchObject({ usuario: 'valentina', rol: 'ADMIN' });
    }
  });
});

describe('F2 · Sesión: yo y el tipo Usuario', () => {
  it('CA-11: yo sin sesión devuelve null sin errores', async () => {
    const r = await ejecutar<{ yo: UsuarioRespuesta | null }>(YO);

    expect(r.errors).toBeUndefined();
    expect(r.data?.yo).toBeNull();
  });

  it('CA-12: yo con sesión devuelve el usuario y su rol', async () => {
    const r = await ejecutar<{ yo: UsuarioRespuesta | null }>(YO, {}, { como: 'barista' });

    expect(r.errors).toBeUndefined();
    expect(r.data?.yo).toEqual({ usuario: 'barista', rol: 'BARISTA' });
  });

  it('CA-13: el tipo Usuario no tiene campo de contraseña', async () => {
    const r = await ejecutar('query Yo { yo { password } }', {}, { como: 'admin' });

    expect(codigoDeError(r)).toBe('GRAPHQL_VALIDATION_FAILED');
  });
});
