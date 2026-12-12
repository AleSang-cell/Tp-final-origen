import { crearSesion, destruirSesion, limpiarCookieSesion } from '../../middleware/sesion';
import * as intentos from '../../services/intentos.service';
import * as usuarios from '../../services/usuarios.service';
import type { UsuarioSesion } from '../../tipos';
import { demasiadosIntentos, noAutenticado } from '../errores';
import type { MutationResolvers, QueryResolvers, UsuarioResolvers } from '../generado';
import { validar } from '../validar';
import { esquemaLogin, MENSAJES_SESION } from '../validaciones/sesion';
import type { ResolversDeDominio } from './tipos';

/**
 * Resolvers del dominio "usuario": sesión y tipo Usuario.
 * Dueño: Gian (Fase 2). Spec: openspec/changes/f2-sesion
 *
 * La sesión es la del TP4 (cookie sid, src/middleware/sesion.ts): los
 * resolvers la crean y la destruyen con ctx.req y ctx.res.
 */

const Mutation: Pick<MutationResolvers, 'login' | 'logout'> = {
  login: async (_padre, args, ctx) => {
    const { usuario, contrasena } = validar(esquemaLogin, args);
    const ip = ctx.req.ip ?? 'desconocida';

    // Se controla en cada login que se ejecuta, también cuando llega con alias.
    if (intentos.estaBloqueado(ip, usuario)) throw demasiadosIntentos();

    const encontrado = await usuarios.autenticar(usuario, contrasena);
    if (!encontrado) {
      intentos.registrarFallo(ip, usuario);
      // Mismo mensaje para usuario inexistente y contraseña incorrecta (falla 17).
      throw noAutenticado(MENSAJES_SESION.INCORRECTO);
    }

    const sesion: UsuarioSesion = {
      id: encontrado.id,
      username: encontrado.username,
      rol: encontrado.rol,
      nombre: encontrado.nombre,
    };
    crearSesion(ctx.req, ctx.res, sesion);
    return sesion;
  },

  /** Invalida la sesión en el servidor y borra la cookie. Sin sesión, también devuelve true. */
  logout: (_padre, _args, ctx) => {
    destruirSesion(ctx.req);
    limpiarCookieSesion(ctx.res);
    return true;
  },
};

const Query: Pick<QueryResolvers, 'yo'> = {
  yo: (_padre, _args, ctx) => ctx.usuario,
};

/** El padre es UsuarioSesion (id, username, rol, nombre): nunca la contraseña. */
const Usuario: Pick<UsuarioResolvers, 'usuario'> = {
  usuario: (padre) => padre.username,
};

export const resolversUsuario: ResolversDeDominio = { Mutation, Query, Usuario };
