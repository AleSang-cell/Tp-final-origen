import * as pedidos from '../../services/pedidos.service';
import { requiereRol } from '../autorizacion';
import { noEncontrado } from '../errores';
import type {
  ItemPedidoResolvers,
  MutationResolvers,
  PedidoResolvers,
  QueryResolvers,
} from '../generado';
import { validar } from '../validar';
import { limiteSchema, MENSAJES_PEDIDOS, nuevoPedidoSchema } from '../validaciones/pedidos';
import type { ResolversDeDominio } from './tipos';

/**
 * Resolvers del dominio "pedido".
 * Dueño: Kloster (Fase 1). Specs: openspec/changes/f1-pedidos-crear, f1-pedidos-seguir,
 * f1-cola-barra y f1-sin-n-mas-1
 */

const Query: Pick<QueryResolvers, 'pedido' | 'pedidos'> = {
  /** La cola de la barra, solo para el personal. El rol se controla primero. */
  pedidos: (_padre, args, ctx) => {
    requiereRol(ctx, 'barista', 'mozo', 'admin');
    return pedidos.listarCola({
      estado: args.estado ?? null,
      mesaId: args.mesaId ?? null,
      limite: validar(limiteSchema, args.limite),
    });
  },

  /** Público a propósito: conocer el id alcanza. Un id mal formado no llega a la base. */
  pedido: (_padre, { id }) =>
    /^\d{1,9}$/.test(id) ? pedidos.obtenerParaSeguimiento(Number(id)) : null,
};

const Mutation: Pick<MutationResolvers, 'crearPedido' | 'cambiarEstadoPedido'> = {
  cambiarEstadoPedido: (_padre, { id, estado }, ctx) => {
    requiereRol(ctx, 'barista', 'admin');
    if (!/^\d{1,9}$/.test(id)) throw noEncontrado(MENSAJES_PEDIDOS.NO_EXISTE);
    return pedidos.cambiarEstadoValidando(Number(id), estado);
  },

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
  items: (padre, _args, ctx) => ctx.loaders.itemsPorPedido.load(padre.id),
  total: (padre) => Math.round(Number(padre.total)),
  creadoEn: (padre) => new Date(padre.creado_en).toISOString(),
};

const ItemPedido: Pick<ItemPedidoResolvers, 'producto' | 'subtotal'> = {
  producto: (padre, _args, ctx) => ctx.loaders.productoPorId.load(padre.producto_id),
  subtotal: (padre) => Math.round(Number(padre.precio_unitario) * padre.cantidad),
};

export const resolversPedido: ResolversDeDominio = { Query, Mutation, Pedido, ItemPedido };
