import { describe, it, expect, beforeAll, beforeEach, afterAll, afterEach, vi } from 'vitest';

import * as db from '../../src/db';
import { USUARIOS_INICIALES } from '../../src/inicializar';
import { reiniciarIntentos } from '../../src/services/intentos.service';
import * as usuarios from '../../src/services/usuarios.service';
import { agenteGraphQL, codigoDeError, ejecutar } from '../helpers/graphql';
import { prepararBase, cerrarBase } from '../helpers/base';

/**
 * F3 · Seguridad del login sin REST: inyección SQL, contraseñas y límite de intentos.
 * Spec: openspec/changes/f3-limpieza-rest (CA-9 a CA-13).
 */

beforeAll(prepararBase);
beforeEach(reiniciarIntentos);
afterEach(() => {
  vi.restoreAllMocks();
});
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

/**
 * Manda a la vez 60 login equivocados. La comparación de contraseñas se
 * reemplaza por una que tarda: así las 60 peticiones coinciden siempre y el
 * resultado no depende de la velocidad de bcrypt.
 */
async function sesentaALaVez(usuario: (i: number) => string) {
  const comparar = vi.spyOn(usuarios, 'autenticar').mockImplementation(async () => {
    await new Promise((listo) => setTimeout(listo, 500));
    return null;
  });
  const agente = agenteGraphQL();

  const respuestas = await Promise.all(
    Array.from({ length: 60 }, (_, i) => agente.consultar(LOGIN, { usuario: usuario(i), contrasena: `mala-${i}` }))
  );

  const cuantas = (codigo: string) => respuestas.filter((r) => codigoDeError(r) === codigo).length;
  return {
    comparaciones: comparar.mock.calls.length,
    rechazadas: cuantas('UNAUTHENTICATED'),
    limitadas: cuantas('TOO_MANY_REQUESTS'),
  };
}

describe('F3 · Login del TP4: límite de intentos', () => {
  it('CA-11: de 60 intentos a la vez contra una cuenta se comparan 5', async () => {
    const r = await sesentaALaVez(() => 'valentina');

    expect(r).toEqual({ comparaciones: 5, rechazadas: 5, limitadas: 55 });
  });

  it('CA-12: de 60 intentos a la vez contra cuentas distintas se comparan 30', async () => {
    const r = await sesentaALaVez((i) => `usuario-${i}`);

    expect(r).toEqual({ comparaciones: 30, rechazadas: 30, limitadas: 30 });
  });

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
