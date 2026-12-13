import * as db from '../db';
import type { Numerico, TipoProducto } from '../tipos';

export interface Facturacion {
  facturado: Numerico;
  pedidos: Numerico;
}

export interface ProductoMasVendido {
  id: number;
  nombre: string;
  tipo: string;
  unidades: Numerico;
}

export interface VentaPorVariedad {
  variedad: string | null;
  nombre: string;
  unidades: Numerico;
  total: Numerico;
}

/**
 * Servicio de reportes.
 *
 * -----------------------------------------------------------------------------
 * FALLA — Inyección SQL (OWASP A03:2021)
 * -----------------------------------------------------------------------------
 * El reporte de ventas por origen concatena el origen recibido en la consulta.
 * Es el punto ideal para observar un UNION: el atacante puede elegir qué
 * columnas devuelve la consulta y terminar leyendo tablas que la app
 * nunca debería exponer (por ejemplo, la tabla de usuarios).
 *
 * Corrección: parametrizar la consulta y validar el origen contra una lista
 * blanca (Brasil / Colombia / Etiopía).
 * -----------------------------------------------------------------------------
 */

/** Facturación total: suma de los totales de todos los pedidos. */
export async function facturacion(): Promise<Facturacion> {
  const { rows } = await db.query<Facturacion>(
    'SELECT COALESCE(SUM(total), 0) AS facturado, COUNT(*) AS pedidos FROM pedidos'
  );
  return rows[0];
}

/** Cantidad vendida por producto, agrupada por tipo. */
export async function cantidadVendidaPorTipo(): Promise<Record<string, number>> {
  const { rows } = await db.query<{ tipo: string; unidades: Numerico }>(
    `SELECT pr.tipo, SUM(pi.cantidad) AS unidades
       FROM pedido_items pi
       JOIN productos pr ON pr.id = pi.producto_id
      GROUP BY pr.tipo
      ORDER BY unidades DESC`
  );
  const resultado: Record<string, number> = {};
  for (const fila of rows) {
    resultado[fila.tipo] = Number(fila.unidades);
  }
  return resultado;
}

/** Producto más vendido. */
export async function masVendido(): Promise<ProductoMasVendido | null> {
  const { rows } = await db.query<ProductoMasVendido>(
    `SELECT pr.id, pr.nombre, pr.tipo, SUM(pi.cantidad) AS unidades
       FROM pedido_items pi
       JOIN productos pr ON pr.id = pi.producto_id
      GROUP BY pr.id, pr.nombre, pr.tipo
      ORDER BY unidades DESC
      LIMIT 1`
  );
  return rows[0] || null;
}

/** Ventas por origen (variedad). */
export async function ventasPorVariedad(variedad: string): Promise<VentaPorVariedad[]> {
  const sql = `
    SELECT pr.variedad, pr.nombre, SUM(pi.cantidad) AS unidades,
           SUM(pi.cantidad * pi.precio_unitario) AS total
      FROM pedido_items pi
      JOIN productos pr ON pr.id = pi.producto_id
     WHERE pr.variedad = $1
     GROUP BY pr.variedad, pr.nombre`;

  const { rows } = await db.query<VentaPorVariedad>(sql, [variedad]);
  return rows;
}

export interface VentaPorOrigen {
  origen: string;
  unidades: Numerico;
  facturado: Numerico;
}

/**
 * Ventas por origen entre dos fechas (GraphQL, f2-admin). Consulta parametrizada.
 * desde se incluye y hasta se excluye; sin fechas se cuentan todos los pedidos.
 * Los pedidos cancelados no cuentan. La pastelería (sin origen) queda afuera.
 */
export async function ventasPorOrigen(rango: { desde?: Date; hasta?: Date } = {}): Promise<VentaPorOrigen[]> {
  const desde = rango.desde ?? new Date(0);
  const hasta = rango.hasta ?? new Date('3000-01-01T00:00:00Z');
  const { rows } = await db.query<VentaPorOrigen>(
    `SELECT pr.variedad AS origen,
            SUM(pi.cantidad) AS unidades,
            SUM(pi.cantidad * pi.precio_unitario) AS facturado
       FROM pedido_items pi
       JOIN pedidos pe ON pe.id = pi.pedido_id
       JOIN productos pr ON pr.id = pi.producto_id
      WHERE pr.variedad IS NOT NULL
        AND pe.estado <> 'cancelado'
        AND pe.creado_en >= $1::timestamptz
        AND pe.creado_en < $2::timestamptz
      GROUP BY pr.variedad
      ORDER BY pr.variedad`,
    [desde.toISOString(), hasta.toISOString()]
  );
  return rows;
}

/** Ticket promedio por pedido. */
export async function ticketPromedio(): Promise<{ promedio: Numerico }> {
  const { rows } = await db.query<{ promedio: Numerico }>(
    'SELECT COALESCE(AVG(total), 0) AS promedio FROM pedidos'
  );
  return rows[0];
}

export interface ResumenDeVentas {
  facturado: number;
  pedidos: number;
  ticketPromedio: number;
  masVendido: { nombre: string; tipo: TipoProducto; unidades: number } | null;
  unidadesPorTipo: { tipo: TipoProducto; unidades: number }[];
}

/**
 * Indicadores del panel (GraphQL, f2-panel). A diferencia de las funciones de
 * arriba (que siguen para REST hasta el cierre), los pedidos cancelados no
 * cuentan y todo vuelve como número. El ticket promedio se redondea al entero.
 */
export async function resumenVentas(): Promise<ResumenDeVentas> {
  const totales = await db.query<Facturacion>(
    `SELECT COALESCE(SUM(total), 0) AS facturado, COUNT(*) AS pedidos
       FROM pedidos
      WHERE estado <> 'cancelado'`
  );
  const facturado = Number(totales.rows[0]?.facturado ?? 0);
  const pedidos = Number(totales.rows[0]?.pedidos ?? 0);

  const masVendido = await db.query<{ nombre: string; tipo: TipoProducto; unidades: Numerico }>(
    `SELECT pr.nombre, pr.tipo, SUM(pi.cantidad) AS unidades
       FROM pedido_items pi
       JOIN pedidos pe ON pe.id = pi.pedido_id
       JOIN productos pr ON pr.id = pi.producto_id
      WHERE pe.estado <> 'cancelado'
      GROUP BY pr.id, pr.nombre, pr.tipo
      ORDER BY unidades DESC, pr.id
      LIMIT 1`
  );
  const primero = masVendido.rows[0];

  const porTipo = await db.query<{ tipo: TipoProducto; unidades: Numerico }>(
    `SELECT pr.tipo, SUM(pi.cantidad) AS unidades
       FROM pedido_items pi
       JOIN pedidos pe ON pe.id = pi.pedido_id
       JOIN productos pr ON pr.id = pi.producto_id
      WHERE pe.estado <> 'cancelado'
      GROUP BY pr.tipo
      ORDER BY unidades DESC, pr.tipo`
  );

  return {
    facturado,
    pedidos,
    ticketPromedio: pedidos > 0 ? Math.round(facturado / pedidos) : 0,
    masVendido: primero
      ? { nombre: primero.nombre, tipo: primero.tipo, unidades: Number(primero.unidades) }
      : null,
    unidadesPorTipo: porTipo.rows.map((fila) => ({ tipo: fila.tipo, unidades: Number(fila.unidades) })),
  };
}
