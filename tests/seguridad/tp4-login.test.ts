import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest';

import * as db from '../../src/db';
import { USUARIOS_INICIALES } from '../../src/inicializar';
import { reiniciarIntentos } from '../../src/services/intentos.service';
import { agenteGraphQL, codigoDeError, ejecutar } from '../helpers/graphql';
import { prepararBase, cerrarBase } from '../helpers/base';

/**
 * F3 · Seguridad del login sin REST: inyección SQL, contraseñas y límite de intentos.
 * Spec: openspec/changes/f3-limpieza-rest (CA-9 a CA-13).
 */

beforeAll(prepararBase);
beforeEach(reiniciarIntentos);
afterAll(cerrarBase);

const LOGIN = `
  mutation Login($usuario: String!, $contrasena: String!) {
    login(usuario: $usuario, contrasena: $contrasena) { id }
  }
`;
const YO = 'query Yo { yo { usuario } }';

const valentina = USUARIOS_INICIALES.find((u) => u.username === 'valentina');
if (!valentina) throw new Error('Falta el usuario de prueba valentina');

describe('F3 · Login del TP4: inyección SQL y contraseñas', () => {
  it.each(["' OR 1=1 --", "valentina'--", "valentina' OR '1'='1"])(
    'CA-9: el login no acepta la inyección SQL %s',
    async (usuario) => {
      const agente = agenteGraphQL();

      const r = await agente.consultar(LOGIN, { usuario, contrasena: 'x' });
      const yo = await agente.consultar<{ yo: { usuario: string } | null }>(YO);

      expect(codigoDeError(r)).toBe('UNAUTHENTICATED');
      expect(String(r.respuesta.headers['set-cookie'] ?? '')).not.toContain('sid=');
      expect(yo.errors).toBeUndefined();
      expect(yo.data?.yo).toBeNull();
    }
  );

  it('CA-10: la carga inicial guarda las contraseñas con bcrypt', async () => {
    const { rows } = await db.query<{ username: string; password: string }>('SELECT username, password FROM usuarios');

    expect(rows.length).toBeGreaterThanOrEqual(4);
    for (const { username, password } of rows) {
      const original = USUARIOS_INICIALES.find((u) => u.username === username)?.password;
      expect(password, username).toMatch(/^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$/);
      expect(password, username).not.toBe(original);
    }
  });
});

describe('F3 · Login del TP4: límite de intentos', () => {
  it('CA-13: un login correcto devuelve su lugar', async () => {
    const entrar = (contrasena: string) => ejecutar(LOGIN, { usuario: 'valentina', contrasena });
    for (let i = 0; i < 4; i += 1) {
      expect(codigoDeError(await entrar(`mala-${i}`))).toBe('UNAUTHENTICATED');
    }

    for (let i = 0; i < 3; i += 1) {
      expect((await entrar(valentina.password)).errors).toBeUndefined();
    }

    expect(codigoDeError(await entrar('mala-5'))).toBe('UNAUTHENTICATED');
    expect(codigoDeError(await entrar(valentina.password))).toBe('TOO_MANY_REQUESTS');
  });
});
