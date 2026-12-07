import type { ResolversDeDominio } from './tipos';

/**
 * Resolvers del dominio "test".
 * Dueño: Naza (Fase 4). Solo se carga con NODE_ENV=test (resetear y sembrar).
 *
 * Exporta sus pedazos de Query, Mutation y de sus tipos, por ejemplo:
 *   { Query: { ... }, Mutation: { ... }, Pedido: { mesa: ... } }
 * El índice (index.ts) los une: no hace falta tocarlo.
 */
export const resolversTest: ResolversDeDominio = {};
