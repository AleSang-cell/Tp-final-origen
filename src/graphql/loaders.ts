/**
 * DataLoaders de la API GraphQL.
 *
 * Se crean de nuevo en cada petición (ver contexto.ts): la caché de un
 * DataLoader nunca se comparte entre usuarios ni entre peticiones.
 *
 * Por ahora no hay loaders. Kloster los agrega en la Fase 1 (productoPorId,
 * mesaPorId, itemsPorPedido, pedidosPorMesa) para resolver el N+1.
 */

// Vacío hasta la Fase 1: se reemplaza por una interfaz con un campo por loader.
export type Loaders = Record<string, never>;

export function crearLoaders(): Loaders {
  return {};
}
