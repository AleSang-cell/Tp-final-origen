import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest';
import request from 'supertest';

import app from '../../src/app';
import { USUARIOS_INICIALES } from '../../src/inicializar';
import { reiniciarIntentos } from '../../src/services/intentos.service';
import { agenteGraphQL } from '../helpers/graphql';
import { prepararBase, cerrarBase } from '../helpers/base';

/**
 * F2 · Sesión por HTTP: cookie de sesión, logout e invalidación en el servidor.
 * Spec: openspec/changes/f2-sesion (CA-1 y CA-14 a CA-16).
 */

beforeAll(prepararBase);
beforeEach(reiniciarIntentos);
afterAll(cerrarBase);

const LOGIN = `
  mutation Login($usuario: String!, $contrasena: String!) {
    login(usuario: $usuario, contrasena: $contrasena) { id usuario rol }
  }
`;
const YO = 'query Yo { yo { usuario } }';
const LOGOUT = 'mutation Logout { logout }';

const valentina = USUARIOS_INICIALES.find((u) => u.username === 'valentina');
if (!valentina) throw new Error('Falta el usuario de prueba valentina');

/** Devuelve la cookie sid que setea la respuesta (por ejemplo, "sid=abc; Path=/; HttpOnly"). */
function cookieSid(headers: Record<string, unknown>): string {
  const setCookie = ([] as string[]).concat((headers['set-cookie'] as string | string[] | undefined) ?? []);
  const sid = setCookie.find((c) => c.startsWith('sid='));
  if (!sid) throw new Error('La respuesta no trae la cookie sid');
  return sid;
}

describe('F2 · Sesión por HTTP', () => {
  it('CA-1: el login correcto devuelve el usuario y setea la cookie sid HttpOnly y SameSite=Lax', async () => {
    const r = await agenteGraphQL().consultar<{ login: { usuario: string; rol: string } }>(LOGIN, {
      usuario: valentina.username,
      contrasena: valentina.password,
    });

    expect(r.errors).toBeUndefined();
    expect(r.data?.login).toMatchObject({ usuario: 'valentina', rol: 'ADMIN' });
    const sid = cookieSid(r.respuesta.headers);
    expect(sid).toMatch(/HttpOnly/i);
    expect(sid).toMatch(/SameSite=Lax/i);
  });

  it('CA-14: logout devuelve true y después yo devuelve null', async () => {
    const agente = agenteGraphQL();
    await agente.iniciarSesion('admin');
    const antes = await agente.consultar<{ yo: { usuario: string } | null }>(YO);
    expect(antes.data?.yo?.usuario).toBe('valentina');

    const salida = await agente.consultar<{ logout: boolean }>(LOGOUT);
    const despues = await agente.consultar<{ yo: { usuario: string } | null }>(YO);

    expect(salida.data?.logout).toBe(true);
    expect(despues.data?.yo).toBeNull();
  });

  it('CA-15: la cookie vieja no recupera la sesión después del logout', async () => {
    const agente = agenteGraphQL();
    const entrada = await agente.iniciarSesion('admin');
    const sidViejo = cookieSid(entrada.respuesta.headers).split(';')[0];
    await agente.consultar(LOGOUT);

    const respuesta = await request(app)
      .post('/graphql')
      .set('Content-Type', 'application/json')
      .set('Cookie', sidViejo)
      .send({ query: YO });

    expect(respuesta.body.data?.yo).toBeNull();
  });

  it('CA-16: logout sin sesión devuelve true', async () => {
    const r = await agenteGraphQL().consultar<{ logout: boolean }>(LOGOUT);

    expect(r.errors).toBeUndefined();
    expect(r.data?.logout).toBe(true);
  });
});
