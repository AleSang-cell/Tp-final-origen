import type { ResolversDeDominio } from './tipos';

/**
 * Valores internos de los enums (los de la base en minúscula).
 * Dueño: Gian (pieza 0.B). El contenido está en el plan de trabajo:
 *   EstadoPedido: { PENDIENTE: 'abierto', ... }, Rol: { ADMIN: 'admin', ... }, ...
 * Ojo: Apollo rechaza un enum que no existe en el esquema, así que se completa
 * junto con el schema.graphql definitivo.
 */
export const resolversEnums: ResolversDeDominio = {};
