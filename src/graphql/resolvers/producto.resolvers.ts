import { NOTAS_ORIGEN, calcularPrecio } from '../../catalogo';
import * as catalogo from '../../services/catalogo.service';
import type { Producto as FilaProducto, ProductoConPrecio } from '../../tipos';
import { requiereRol } from '../autorizacion';
import { errorEntrada, noEncontrado } from '../errores';
import type { MutationResolvers, ProductoResolvers, QueryResolvers } from '../generado';
import { validar } from '../validar';
import {
  esquemaIdProducto,
  esquemaProducto,
  esquemaProductos,
  MENSAJES_PRODUCTO,
} from '../validaciones/catalogo';
import type { ResolversDeDominio } from './tipos';

/**
 * Resolvers del dominio "producto".
 * Dueño: Gian (Fase 2). Specs: openspec/changes/f2-catalogo, f2-precio y f2-panel
 *
 * Los resolvers validan la entrada y llaman a catalogo.service: no tienen SQL.
 * El padre de cada campo de Producto es la fila de la tabla productos
 * (mapper ProductoModelo), venga del catálogo o de los loaders de pedidos.
 */

const Query: Pick<QueryResolvers, 'productos' | 'producto'> = {
  /** Catálogo público: solo productos activos, en el orden del menú. */
  productos: (_padre, args) => catalogo.listar(validar(esquemaProductos, args)),

  /** Un producto activo por id, o null si no existe o está dado de baja. */
  producto: (_padre, args) => {
    const { id } = validar(esquemaIdProducto, args);
    return catalogo.obtenerActivo(id);
  },
};

const Producto: Pick<ProductoResolvers, 'precio' | 'tamanio' | 'gramosCafe' | 'variedad'> = {
  /**
   * Precio de dominio (f2-precio): siempre calcularPrecio() de las columnas de
   * la fila, nunca el `precio` que pueda traer. Así vale lo mismo venga del
   * catálogo, de los loaders de pedidos o del panel. Math.round() evita
   * decimales si algún día se cargan precios por gramo con centavos.
   */
  precio: (padre) => Math.round(calcularPrecio(padre)),
  tamanio: (padre) => padre.tamano,
  gramosCafe: (padre) => padre.gramos,
  variedad: (padre) =>
    padre.variedad ? { nombre: padre.variedad, descripcion: NOTAS_ORIGEN[padre.variedad] } : null,
};

/** Una fila recién guardada, con el precio que espera el mapper ProductoModelo. */
function conPrecio(fila: FilaProducto): ProductoConPrecio {
  return { ...fila, precio: calcularPrecio(fila) };
}

/** Guarda y convierte el error de nombre único de la base (23505) en un error de entrada. */
async function sinNombreRepetido<T>(guardar: () => Promise<T>): Promise<T> {
  try {
    return await guardar();
  } catch (error) {
    if ((error as { code?: string }).code === '23505') throw errorEntrada(MENSAJES_PRODUCTO.REPETIDO);
    throw error;
  }
}

/**
 * ABM del panel (f2-panel): solo ADMIN. Cada mutación controla el rol PRIMERO,
 * después valida la entrada y recién ahí llama a catalogo.service.
 */
const Mutation: Pick<MutationResolvers, 'crearProducto' | 'actualizarProducto' | 'eliminarProducto'> = {
  crearProducto: async (_padre, args, ctx) => {
    requiereRol(ctx, 'admin');
    const datos = validar(esquemaProducto, args.input);
    return conPrecio(await sinNombreRepetido(() => catalogo.crear(datos)));
  },

  /** Recibe el formulario completo. No reactiva un producto dado de baja. */
  actualizarProducto: async (_padre, args, ctx) => {
    requiereRol(ctx, 'admin');
    const { id } = validar(esquemaIdProducto, args);
    const datos = validar(esquemaProducto, args.input);

    if (!(await catalogo.obtenerActivo(id))) throw noEncontrado(MENSAJES_PRODUCTO.NO_EXISTE);
    const actualizado = await sinNombreRepetido(() => catalogo.actualizar(id, { ...datos, activo: true }));
    if (!actualizado) throw noEncontrado(MENSAJES_PRODUCTO.NO_EXISTE);
    return conPrecio(actualizado);
  },

  /** Baja lógica (activo = false): los pedidos viejos conservan el producto. */
  eliminarProducto: async (_padre, args, ctx) => {
    requiereRol(ctx, 'admin');
    const { id } = validar(esquemaIdProducto, args);
    const eliminado = await catalogo.eliminar(id);
    if (!eliminado) throw noEncontrado(MENSAJES_PRODUCTO.NO_EXISTE);
    return conPrecio(eliminado);
  },
};

export const resolversProducto: ResolversDeDominio = { Query, Mutation, Producto };
