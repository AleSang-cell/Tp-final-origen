import { requiereRol } from '../autorizacion';
import type { MesaResolvers, PedidoResolvers } from '../generado';
import type { ResolversDeDominio } from './tipos';

/**
 * Resolvers del dominio "mesa".
 * Dueño: Kloster (Fase 1). Specs: openspec/changes/f1-pedidos-crear,
 * f1-sin-n-mas-1 y f1-falla-30
 */

const MAXIMO_POR_MESA = 50;

const Pedido: Pick<PedidoResolvers, 'mesa'> = {
  mesa: (padre, _args, ctx) => (padre.mesa_id ? ctx.loaders.mesaPorId.load(padre.mesa_id) : null),
};

const Mesa: Pick<MesaResolvers, 'pedidos'> = {
  /**
   * Solo el personal (falla 30): a la mesa también se llega desde una consulta pública.
   * El filtro va en memoria: una sola consulta aunque haya alias con estados distintos.
   */
  pedidos: async (padre, { estado }, ctx) => {
    requiereRol(ctx, 'barista', 'mozo', 'admin');
    const pedidos = await ctx.loaders.pedidosPorMesa.load(padre.id);
    return pedidos.filter((p) => !estado || p.estado === estado).slice(0, MAXIMO_POR_MESA);
  },
};

export const resolversMesa: ResolversDeDominio = { Pedido, Mesa };
