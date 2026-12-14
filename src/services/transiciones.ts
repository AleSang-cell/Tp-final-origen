import type { VALORES_INTERNOS } from '../graphql/resolvers/enums';

/**
 * Transiciones de estado de un pedido (spec f1-cola-barra).
 * Trabaja con los nombres del esquema; la traducción al valor de la base se hace
 * en el service.
 */
export type EstadoPedido = keyof typeof VALORES_INTERNOS.EstadoPedido;

const PERMITIDAS: Record<EstadoPedido, readonly EstadoPedido[]> = {
  PENDIENTE: ['EN_PREPARACION', 'CANCELADO'],
  EN_PREPARACION: ['LISTO'],
  LISTO: ['ENTREGADO'],
  ENTREGADO: [],
  CANCELADO: [],
};

export function transicionValida(desde: EstadoPedido, hacia: EstadoPedido): boolean {
  return PERMITIDAS[desde].includes(hacia);
}
