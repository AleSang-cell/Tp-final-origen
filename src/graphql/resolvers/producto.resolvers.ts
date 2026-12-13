import { NOTAS_ORIGEN, calcularPrecio } from '../../catalogo';
import * as catalogo from '../../services/catalogo.service';
import type { ProductoResolvers, QueryResolvers } from '../generado';
import { validar } from '../validar';
import { esquemaIdProducto, esquemaProductos } from '../validaciones/catalogo';
import type { ResolversDeDominio } from './tipos';

/**
 * Resolvers del dominio "producto".
 * Dueño: Gian (Fase 2). Specs: openspec/changes/f2-catalogo y f2-precio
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

export const resolversProducto: ResolversDeDominio = { Query, Producto };
