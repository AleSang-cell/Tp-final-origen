import type { Request, Response } from 'express';

import { obtenerSesion } from '../middleware/sesion';
import type { UsuarioSesion } from '../tipos';
import { crearLoaders, type Loaders } from './loaders';

/**
 * Contexto de cada operación GraphQL.
 *
 * - usuario: el de la sesión con cookie del TP4, o null. Sale SOLO de la
 *   sesión del servidor: nunca de argumentos ni cabeceras del cliente.
 * - loaders: DataLoaders nuevos por petición.
 * - req y res: para leer y escribir la cookie de sesión (login y logout).
 */
export interface Contexto {
  req: Request;
  res: Response;
  usuario: UsuarioSesion | null;
  loaders: Loaders;
}

export async function crearContexto({ req, res }: { req: Request; res: Response }): Promise<Contexto> {
  const sesion = obtenerSesion(req);
  return {
    req,
    res,
    usuario: sesion ? sesion.usuario : null,
    loaders: crearLoaders(),
  };
}
