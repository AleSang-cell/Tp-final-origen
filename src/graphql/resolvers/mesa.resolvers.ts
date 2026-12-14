import * as mesas from '../../services/mesas.service';
import type { PedidoResolvers } from '../generado';
import type { ResolversDeDominio } from './tipos';

/**
 * Resolvers del dominio "mesa".
 * Dueño: Kloster (Fase 1). Specs: openspec/changes/f1-pedidos-crear y f1-falla-30
 *
 * Mesa.pedidos se agrega junto con su control de rol (f1-falla-30).
 */

const Pedido: Pick<PedidoResolvers, 'mesa'> = {
  mesa: (padre) => (padre.mesa_id ? mesas.obtenerPorId(padre.mesa_id) : null),
};

export const resolversMesa: ResolversDeDominio = { Pedido };
