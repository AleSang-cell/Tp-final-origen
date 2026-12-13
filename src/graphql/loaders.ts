import DataLoader from 'dataloader';

import * as lotes from '../services/lotes.service';

/**
 * DataLoaders de la petición.
 * Dueño: Kloster (Fase 1). Spec: openspec/changes/f1-sin-n-mas-1
 *
 * Se crean por petición (contexto.ts): la caché no se comparte entre usuarios.
 */
export function crearLoaders() {
  return {
    itemsPorPedido: new DataLoader(lotes.itemsPorPedidos),
    productoPorId: new DataLoader(lotes.productosPorIds),
    mesaPorId: new DataLoader(lotes.mesasPorIds),
    pedidosPorMesa: new DataLoader(lotes.pedidosPorMesas),
  };
}

export type Loaders = ReturnType<typeof crearLoaders>;
