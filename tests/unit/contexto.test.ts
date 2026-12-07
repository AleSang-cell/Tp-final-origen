import { describe, it, expect } from 'vitest';
import type { Request, Response } from 'express';
import { crearContexto } from '../../src/graphql/contexto';
import { crearSesion } from '../../src/middleware/sesion';
import type { UsuarioSesion } from '../../src/tipos';

function peticion(cookie?: string): Request {
  return { headers: cookie ? { cookie } : {} } as unknown as Request;
}

function respuesta(): Response {
  const res = { cookie: () => res, clearCookie: () => res };
  return res as unknown as Response;
}

describe('F1 · Contexto de GraphQL', () => {
  it('CA-5: sin cookie de sesión el usuario es null y hay loaders', async () => {
    const ctx = await crearContexto({ req: peticion(), res: respuesta() });

    expect(ctx.usuario).toBeNull();
    expect(typeof ctx.loaders).toBe('object');
  });

  it('CA-6: con una sesión válida el contexto trae al usuario de esa sesión', async () => {
    const usuario: UsuarioSesion = { id: 7, username: 'barista', rol: 'barista', nombre: 'Barista' };
    const sid = crearSesion(peticion(), respuesta(), usuario);

    const ctx = await crearContexto({ req: peticion(`sid=${sid}`), res: respuesta() });

    expect(ctx.usuario).toMatchObject({ id: 7, username: 'barista', rol: 'barista' });
  });

  it('CA-6: con una cookie sid que no existe el usuario es null', async () => {
    const ctx = await crearContexto({ req: peticion('sid=inventada'), res: respuesta() });

    expect(ctx.usuario).toBeNull();
  });

  it('CA-7: cada petición recibe loaders nuevos', async () => {
    const a = await crearContexto({ req: peticion(), res: respuesta() });
    const b = await crearContexto({ req: peticion(), res: respuesta() });

    expect(a.loaders).not.toBe(b.loaders);
  });
});
