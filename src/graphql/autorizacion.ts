import type { Rol, UsuarioSesion } from '../tipos';
import type { Contexto } from './contexto';
import { noAutenticado, prohibido } from './errores';

/**
 * Control de sesión y de rol para los resolvers.
 * Dueño: Gian (pieza 0.B). Spec: openspec/changes/f0b-contrato-graphql
 *
 * Reciben solo el usuario del contexto, así se testean sin Express ni Apollo.
 * Los roles van con los valores internos (los de la base): 'admin', 'barista'...
 *
 * @example
 *   const usuario = requiereRol(ctx, 'barista', 'admin');
 */

type ContextoConUsuario = Pick<Contexto, 'usuario'>;

/** Devuelve el usuario de la sesión, o lanza UNAUTHENTICATED si no hay sesión. */
export function requiereSesion(ctx: ContextoConUsuario): UsuarioSesion {
  if (!ctx.usuario) throw noAutenticado();
  return ctx.usuario;
}

/**
 * Devuelve el usuario si tiene alguno de los roles permitidos.
 * Sin sesión lanza UNAUTHENTICATED; con un rol que no alcanza, FORBIDDEN.
 */
export function requiereRol(ctx: ContextoConUsuario, ...roles: [Rol, ...Rol[]]): UsuarioSesion {
  const usuario = requiereSesion(ctx);
  if (!roles.includes(usuario.rol)) throw prohibido();
  return usuario;
}
