/**
 * Forma de los resolvers de cada dominio: un mapa de tipo GraphQL
 * (Query, Mutation, Pedido, Rol...) a sus resolvers o valores de enum.
 *
 * Es deliberadamente general para que el índice pueda unirlos. Dentro de cada
 * archivo de dominio, tipar los resolvers con los tipos que genera codegen
 * (src/graphql/generado.ts), por ejemplo `satisfies Resolvers` o
 * `QueryResolvers<Contexto>`.
 */
export type ResolversDeDominio = Record<string, Record<string, unknown>>;
