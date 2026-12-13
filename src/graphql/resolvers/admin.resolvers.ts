import * as conexion from '../../services/conexion.service';
import * as reportes from '../../services/reportes.service';
import * as usuarios from '../../services/usuarios.service';
import { requiereRol } from '../autorizacion';
import { noEncontrado, prohibido } from '../errores';
import type { MutationResolvers, QueryResolvers } from '../generado';
import { validar } from '../validar';
import { esquemaCambiarRol, esquemaProbarConexion, esquemaReporte } from '../validaciones/admin';
import type { ResolversDeDominio } from './tipos';

/**
 * Resolvers de administración: solo para el rol ADMIN.
 * Dueño: Gian (Fase 2). Specs: openspec/changes/f2-admin y f2-panel (resumenVentas)
 *
 * Cada resolver controla el rol PRIMERO (requiereRol), después valida la
 * entrada y recién ahí llama al service. Los campos de Usuario los resuelve
 * usuario.resolvers.ts.
 */

const Query: Pick<QueryResolvers, 'usuarios' | 'reportePorOrigen' | 'resumenVentas'> = {
  usuarios: async (_padre, _args, ctx) => {
    requiereRol(ctx, 'admin');
    const lista = await usuarios.listar();
    // Solo los campos de la sesión: el hash de la contraseña no sale del service.
    return lista.map(({ id, username, rol, nombre }) => ({ id, username, rol, nombre }));
  },

  reportePorOrigen: async (_padre, args, ctx) => {
    requiereRol(ctx, 'admin');
    const rango = validar(esquemaReporte, args);
    const filas = await reportes.ventasPorOrigen(rango);
    return filas.map((fila) => ({
      origen: fila.origen,
      unidades: Number(fila.unidades),
      facturado: Number(fila.facturado),
    }));
  },

  /** Indicadores del panel (f2-panel). Los pedidos cancelados no cuentan. */
  resumenVentas: (_padre, _args, ctx) => {
    requiereRol(ctx, 'admin');
    return reportes.resumenVentas();
  },
};

const Mutation: Pick<MutationResolvers, 'cambiarRol' | 'probarConexion'> = {
  cambiarRol: async (_padre, args, ctx) => {
    const admin = requiereRol(ctx, 'admin');
    const { usuarioId, rol } = validar(esquemaCambiarRol, args);
    // Falla 19 del TP4: nadie se cambia su propio rol.
    if (usuarioId === admin.id) throw prohibido('No podés cambiar tu propio rol.');

    const actualizado = await usuarios.actualizar(usuarioId, { rol });
    if (!actualizado) throw noEncontrado('El usuario no existe.');
    const { id, username, nombre } = actualizado;
    return { id, username, rol: actualizado.rol, nombre };
  },

  probarConexion: (_padre, args, ctx) => {
    requiereRol(ctx, 'admin');
    const { host } = validar(esquemaProbarConexion, args);
    return conexion.probarConexion(host);
  },
};

export const resolversAdmin: ResolversDeDominio = { Query, Mutation };
