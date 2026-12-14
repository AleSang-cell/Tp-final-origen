import * as pedidos from '../../services/pedidos.service';
import type { ItemPedidoResolvers, MutationResolvers, PedidoResolvers } from '../generado';
import { validar } from '../validar';
import { nuevoPedidoSchema } from '../validaciones/pedidos';
import type { ResolversDeDominio } from './tipos';

/**
 * Resolvers del dominio "pedido".
 * Dueño: Kloster (Fase 1). Spec: openspec/changes/f1-pedidos-crear
 */

const Mutation: Pick<MutationResolvers, 'crearPedido'> = {
  /** Público: cualquiera puede pedir, con o sin sesión. */
  crearPedido: (_padre, args, ctx) => {
    const { mesaId, items } = validar(nuevoPedidoSchema, args.input);
    return pedidos.crearDesdeGraphQL({
      mesaId: mesaId ?? null,
      cliente: ctx.usuario?.username ?? null,
      items: items.map((i) => ({ productoId: Number(i.productoId), cantidad: i.cantidad })),
    });
  },
};

// estado no necesita resolver: la base guarda el valor interno del enum.
// total y subtotal son los precios del momento del pedido, no se recalculan.
const Pedido: Pick<PedidoResolvers, 'items' | 'total' | 'creadoEn'> = {
  items: (padre) => pedidos.listarItems(padre.id),
  total: (padre) => Math.round(Number(padre.total)),
  creadoEn: (padre) => new Date(padre.creado_en).toISOString(),
};

const ItemPedido: Pick<ItemPedidoResolvers, 'producto' | 'subtotal'> = {
  producto: (padre) => pedidos.productoDeItem(padre.producto_id),
  subtotal: (padre) => Math.round(Number(padre.precio_unitario) * padre.cantidad),
};

export const resolversPedido: ResolversDeDominio = { Mutation, Pedido, ItemPedido };
