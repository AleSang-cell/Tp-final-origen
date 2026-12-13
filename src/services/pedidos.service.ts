import * as db from '../db';
import { calcularPrecio } from '../catalogo';
import { errorEntrada, noEncontrado } from '../graphql/errores';
import { VALORES_INTERNOS } from '../graphql/resolvers/enums';
import { MENSAJES_PEDIDOS } from '../graphql/validaciones/pedidos';
import * as mesas from './mesas.service';
import { transicionValida, type EstadoPedido } from './transiciones';
import type {
  ErrorHttp,
  Pedido,
  PedidoConItems,
  PedidoItem,
  Producto,
  ProductoConPrecio,
} from '../tipos';

/** Un renglón del pedido, tal como llega en el cuerpo de la petición. */
export interface ItemPedido {
  productoId: number;
  cantidad: number;
}

/** Pedido nuevo, tal como llega en el cuerpo de la petición. */
export interface NuevoPedido {
  mesa: string;
  cliente: string;
  items: ItemPedido[];
}

/** Id tal como llega en la URL (texto) o ya convertido. */
type Id = number | string;

/**
 * Servicio de pedidos.
 *
 * -----------------------------------------------------------------------------
 * FALLA — Validación de entrada débil o insuficiente (OWASP A04:2021)
 * -----------------------------------------------------------------------------
 * No se valida nada de lo que llega en el cuerpo de la petición:
 *  - `cantidad` puede ser negativa (el total del pedido queda negativo),
 *    cero, un número decimal o un texto.
 *  - No hay un máximo de items ni de cantidad (DoS / facturas absurdas).
 *  - `mesa` y `cliente` no se validan ni se acotan en longitud.
 *  - Si el productoId no existe, la excepción sube y se filtra el stack.
 *
 * La corrección es validar TIPO (entero), RANGO (1..N), LONGITUD y FORMATO
 * de cada campo en el servidor, usando listas blancas.
 * -----------------------------------------------------------------------------
 */

/**
 * Crea un pedido a partir de una lista de items { productoId, cantidad }.
 * Total = suma de calcularPrecio(producto) x cantidad
 */
export async function crear({ mesa, cliente, items }: NuevoPedido): Promise<PedidoConItems | null> {
  // FALLA: no se valida que items exista, sea un array, ni que cada cantidad
  // sea un entero positivo. Los tipos de `NuevoPedido` NO alcanzan: el cuerpo
  // de la petición llega como `any` y en ejecución puede traer cualquier cosa.
  const filas: { productoId: number; cantidad: number; precioUnitario: number }[] = [];

  for (const item of items) {
    // Si el producto no existe, buscarProducto devuelve null y `precio`
    // revienta con un TypeError cuyo stack se filtra al cliente.
    const producto = await buscarProducto(item.productoId);
    if (!producto) {
      const error: ErrorHttp = new Error('Uno de los productos del pedido no existe.');
      error.status = 400;
      throw error;
    }
    const precioUnitario = calcularPrecio(producto);
    filas.push({
      productoId: producto.id,
      cantidad: item.cantidad,
      precioUnitario,
    });
  }

  const total = filas.reduce(
    (acc, f) => acc + f.precioUnitario * f.cantidad,
    0
  );

  const { rows } = await db.query<Pedido>(
    `INSERT INTO pedidos (mesa, cliente, estado, total)
     VALUES ($1, $2, 'abierto', $3)
     RETURNING *`,
    [mesa, cliente, total]
  );
  const pedido = rows[0];

  for (const fila of filas) {
    await db.query(
      `INSERT INTO pedido_items (pedido_id, producto_id, cantidad, precio_unitario)
       VALUES ($1, $2, $3, $4)`,
      [pedido.id, fila.productoId, fila.cantidad, fila.precioUnitario]
    );
  }

  return obtenerConItems(pedido.id);
}

/** Busca un producto por id (helper interno). */
async function buscarProducto(productoId: number): Promise<Producto> {
  const { rows } = await db.query<Producto>('SELECT * FROM productos WHERE id = $1', [productoId]);
  return rows[0];
}

/** Lista pedidos (con filtro opcional por mesa). */
export async function listar(mesa?: string): Promise<Pedido[]> {
  const { rows } = await db.query<Pedido>(
    `SELECT *
       FROM pedidos
      WHERE ($1::text IS NULL OR mesa = $1)
      ORDER BY id DESC`,
    [mesa || null]
  );
  return rows;
}

/** Devuelve un pedido con sus items. */
export async function obtenerConItems(id: Id): Promise<PedidoConItems | null> {
  const { rows: pedidos } = await db.query<Pedido>(
    'SELECT * FROM pedidos WHERE id = $1',
    [id]
  );
  const pedido = pedidos[0];
  if (!pedido) return null;

  const { rows: items } = await db.query<PedidoItem>(
    `SELECT pi.*, pr.nombre AS producto_nombre
       FROM pedido_items pi
       JOIN productos pr ON pr.id = pi.producto_id
      WHERE pi.pedido_id = $1`,
    [id]
  );

  return { ...pedido, items };
}

/** Cambia el estado de un pedido. */
export async function cambiarEstado(id: Id, estado: string): Promise<Pedido | null> {
  const { rows } = await db.query<Pedido>(
    'UPDATE pedidos SET estado = $1 WHERE id = $2 RETURNING *',
    [estado, id]
  );
  return rows[0] || null;
}

// --- API GraphQL (spec f1-pedidos-crear) ------------------------------------
// crear() y el resto de las funciones de arriba las sigue usando REST.

/** Pedido ya validado por el resolver. */
export interface PedidoGraphQL {
  mesaId: number | null;
  cliente: string | null;
  items: ItemPedido[];
}

/**
 * Crea un pedido todo o nada: primero comprueba la mesa y todos los productos,
 * y recién después escribe, dentro de una transacción.
 */
export async function crearDesdeGraphQL({ mesaId, cliente, items }: PedidoGraphQL): Promise<Pedido> {
  const mesa = mesaId === null ? null : await mesas.obtenerPorNumero(mesaId);
  if (mesaId !== null && !mesa) throw errorEntrada(MENSAJES_PEDIDOS.MESA);

  const filas: { productoId: number; cantidad: number; precioUnitario: number }[] = [];
  for (const item of items) {
    const producto = await buscarProducto(item.productoId);
    if (!producto) throw errorEntrada(MENSAJES_PEDIDOS.PRODUCTO);
    filas.push({
      productoId: producto.id,
      cantidad: item.cantidad,
      precioUnitario: calcularPrecio(producto),
    });
  }
  const total = filas.reduce((acc, f) => acc + f.precioUnitario * f.cantidad, 0);

  const conexion = await db.pool.connect();
  try {
    await conexion.query('BEGIN');
    const { rows } = await conexion.query<Pedido>(
      `INSERT INTO pedidos (mesa_id, cliente, estado, total)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [mesa?.id ?? null, cliente, VALORES_INTERNOS.EstadoPedido.PENDIENTE, total]
    );
    for (const fila of filas) {
      await conexion.query(
        `INSERT INTO pedido_items (pedido_id, producto_id, cantidad, precio_unitario)
         VALUES ($1, $2, $3, $4)`,
        [rows[0].id, fila.productoId, fila.cantidad, fila.precioUnitario]
      );
    }
    await conexion.query('COMMIT');
    return rows[0];
  } catch (error) {
    await conexion.query('ROLLBACK');
    throw error;
  } finally {
    conexion.release();
  }
}

/** Renglones de un pedido, en el orden en que se cargaron. */
export async function listarItems(pedidoId: number): Promise<PedidoItem[]> {
  const { rows } = await db.query<PedidoItem>(
    `SELECT pi.*, pr.nombre AS producto_nombre
       FROM pedido_items pi
       JOIN productos pr ON pr.id = pi.producto_id
      WHERE pi.pedido_id = $1
      ORDER BY pi.id`,
    [pedidoId]
  );
  return rows;
}

/** Producto de un renglón, aunque después se haya dado de baja. */
export async function productoDeItem(productoId: number): Promise<ProductoConPrecio> {
  const producto = await buscarProducto(productoId);
  return { ...producto, precio: calcularPrecio(producto) };
}

/** Fila de un pedido para seguirlo por id (spec f1-pedidos-seguir), o null. */
export async function obtenerParaSeguimiento(id: number): Promise<Pedido | null> {
  const { rows } = await db.query<Pedido>('SELECT * FROM pedidos WHERE id = $1', [id]);
  return rows[0] ?? null;
}

// --- Cola de la barra (spec f1-cola-barra) ----------------------------------

export interface FiltrosCola {
  /** Valor interno del estado, como se guarda en la base. */
  estado: string | null;
  /** Número de mesa. */
  mesaId: number | null;
  limite: number;
}

/** Pedidos del más antiguo al más nuevo. Un filtro en null no filtra. */
export async function listarCola({ estado, mesaId, limite }: FiltrosCola): Promise<Pedido[]> {
  const mesa = mesaId === null ? null : await mesas.obtenerPorNumero(mesaId);
  if (mesaId !== null && !mesa) return [];

  const { rows } = await db.query<Pedido>(
    `SELECT *
       FROM pedidos
      WHERE ($1::text IS NULL OR estado = $1)
        AND ($2::int IS NULL OR mesa_id = $2)
      ORDER BY creado_en, id
      LIMIT $3`,
    [estado, mesa?.id ?? null, limite]
  );
  return rows;
}

/** Nombre del esquema de un estado guardado en la base. */
function estadoDelEsquema(interno: string): EstadoPedido {
  const nombres = Object.keys(VALORES_INTERNOS.EstadoPedido) as EstadoPedido[];
  const nombre = nombres.find((n) => VALORES_INTERNOS.EstadoPedido[n] === interno);
  if (!nombre) throw new Error('Estado de pedido desconocido en la base');
  return nombre;
}

/** Cambia el estado solo si la transición es válida desde el estado actual. */
export async function cambiarEstadoValidando(id: number, nuevo: string): Promise<Pedido> {
  const actual = await obtenerParaSeguimiento(id);
  if (!actual) throw noEncontrado(MENSAJES_PEDIDOS.NO_EXISTE);
  if (!transicionValida(estadoDelEsquema(actual.estado), estadoDelEsquema(nuevo))) {
    throw errorEntrada(MENSAJES_PEDIDOS.TRANSICION);
  }

  // El estado actual va en el WHERE: si otra persona lo cambió, no se pisa.
  const { rows } = await db.query<Pedido>(
    'UPDATE pedidos SET estado = $1 WHERE id = $2 AND estado = $3 RETURNING *',
    [nuevo, id, actual.estado]
  );
  if (!rows[0]) throw errorEntrada(MENSAJES_PEDIDOS.TRANSICION);
  return rows[0];
}
