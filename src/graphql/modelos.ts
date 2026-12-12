import type { Comentario, Pedido, PedidoItem, ProductoConPrecio, UsuarioSesion } from '../tipos';

/**
 * Tipos de los padres de cada tipo GraphQL (mappers de codegen).
 * Dueño: Gian (pieza 0.B). Spec: openspec/changes/f0b-contrato-graphql
 *
 * Con estos mappers, cada field resolver recibe como padre la fila de la base
 * (por ejemplo, Producto.gramosCafe recibe un ProductoConPrecio y lee `gramos`).
 * Si una fila cambia (por ejemplo, pedidos con mesa_id en la Fase 1), se
 * actualiza su tipo en src/tipos.ts o acá.
 */

export type ProductoModelo = ProductoConPrecio;

export type PedidoModelo = Pedido;

export type ItemPedidoModelo = PedidoItem;

/** Fila de la tabla mesas (la crea la Fase 1). */
export interface MesaModelo {
  id: number;
  numero: number;
}

export type ResenaModelo = Comentario;

export type UsuarioModelo = UsuarioSesion;
