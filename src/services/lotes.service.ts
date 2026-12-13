import { calcularPrecio } from '../catalogo';
import * as db from '../db';
import type { MesaModelo } from '../graphql/modelos';
import type { Pedido, PedidoItem, Producto, ProductoConPrecio } from '../tipos';

/**
 * Consultas por lote para los DataLoaders (spec f1-sin-n-mas-1).
 * Cada función hace UNA consulta para todas las claves y devuelve los resultados
 * en el mismo orden en que las recibió.
 *
 * El filtro se escribe (col = ANY($1::int[])) IS TRUE porque pg-mem devuelve
 * vacío con la forma directa sobre una columna indexada.
 */

export async function itemsPorPedidos(pedidoIds: readonly number[]): Promise<PedidoItem[][]> {
  const { rows } = await db.query<PedidoItem>(
    `SELECT pi.*, pr.nombre AS producto_nombre
       FROM pedido_items pi
       JOIN productos pr ON pr.id = pi.producto_id
      WHERE (pi.pedido_id = ANY($1::int[])) IS TRUE
      ORDER BY pi.id`,
    [[...pedidoIds]]
  );
  return pedidoIds.map((id) => rows.filter((item) => item.pedido_id === id));
}

/** Incluye los productos dados de baja: un pedido viejo los sigue mostrando. */
export async function productosPorIds(
  ids: readonly number[]
): Promise<(ProductoConPrecio | Error)[]> {
  const { rows } = await db.query<Producto>('SELECT * FROM productos WHERE (id = ANY($1::int[])) IS TRUE', [[...ids]]);
  const porId = new Map(rows.map((p) => [p.id, { ...p, precio: calcularPrecio(p) }]));
  return ids.map((id) => porId.get(id) ?? new Error('Producto de un pedido inexistente'));
}

export async function mesasPorIds(ids: readonly number[]): Promise<(MesaModelo | null)[]> {
  const { rows } = await db.query<MesaModelo>('SELECT id, numero FROM mesas WHERE (id = ANY($1::int[])) IS TRUE', [
    [...ids],
  ]);
  const porId = new Map(rows.map((mesa) => [mesa.id, mesa]));
  return ids.map((id) => porId.get(id) ?? null);
}

export async function pedidosPorMesas(mesaIds: readonly number[]): Promise<Pedido[][]> {
  const { rows } = await db.query<Pedido>(
    'SELECT * FROM pedidos WHERE (mesa_id = ANY($1::int[])) IS TRUE ORDER BY creado_en, id',
    [[...mesaIds]]
  );
  return mesaIds.map((id) => rows.filter((pedido) => pedido.mesa_id === id));
}
