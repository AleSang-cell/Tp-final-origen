import { z } from 'zod';

/**
 * Validación de la entrada del catálogo.
 * Dueño: Gian (Fase 2). Specs: openspec/changes/f2-catalogo y f2-panel
 *
 * Se usa con validar() (src/graphql/validar.ts), que convierte la primera
 * regla que falla en un error BAD_USER_INPUT con estos mensajes.
 */

/** Orígenes que existen en el catálogo (lista blanca). */
export const ORIGENES = ['Brasil', 'Colombia', 'Etiopía'] as const;

/** Máximo de productos por consulta (paginación de la falla 28). */
export const LIMITE_MAXIMO = 50;

export const MENSAJES_CATALOGO = {
  ORIGEN: 'El origen debe ser Brasil, Colombia o Etiopía.',
  TEXTO: 'La búsqueda puede tener hasta 60 caracteres.',
  PRECIO_MAX: 'El precio máximo no puede ser negativo.',
  LIMITE: 'El límite debe estar entre 1 y 50.',
  TIPO: 'Tipo de producto inválido.',
  ID: 'Id de producto inválido.',
} as const;

/** Argumentos de Query.productos, ya traducidos a los nombres de catalogo.service. */
export const esquemaProductos = z
  .object({
    filtro: z
      .object({
        // El enum de GraphQL ya llega con el valor interno (espresso, filtrado, pasteleria).
        tipo: z.enum(['espresso', 'filtrado', 'pasteleria'], MENSAJES_CATALOGO.TIPO).nullish(),
        origen: z.enum(ORIGENES, MENSAJES_CATALOGO.ORIGEN).nullish(),
        texto: z.string().trim().max(60, MENSAJES_CATALOGO.TEXTO).nullish(),
        precioMax: z.number().int().min(0, MENSAJES_CATALOGO.PRECIO_MAX).nullish(),
      })
      .nullish(),
    limite: z
      .number()
      .int(MENSAJES_CATALOGO.LIMITE)
      .min(1, MENSAJES_CATALOGO.LIMITE)
      .max(LIMITE_MAXIMO, MENSAJES_CATALOGO.LIMITE)
      .nullish(),
  })
  .transform(({ filtro, limite }) => ({
    tipo: filtro?.tipo ?? undefined,
    variedad: filtro?.origen ?? undefined,
    // Un texto vacío (o solo espacios) equivale a no filtrar.
    q: filtro?.texto ? filtro.texto : undefined,
    precioMax: filtro?.precioMax ?? undefined,
    limite: limite ?? LIMITE_MAXIMO,
  }));

/**
 * Id de producto: dígitos y mayor que 0. Hasta 9 dígitos, para no superar el
 * máximo de una columna INTEGER (si no, la base respondería con un error interno).
 */
export const esquemaIdProducto = z.object({
  id: z
    .string()
    .regex(/^[1-9]\d{0,8}$/, MENSAJES_CATALOGO.ID)
    .transform(Number),
});

// --- Panel: alta y edición de productos (f2-panel) ---------------------------

export const MENSAJES_PRODUCTO = {
  NOMBRE: 'El nombre debe tener entre 2 y 80 caracteres.',
  CAFE: 'Un café necesita origen, tamaño y gramos.',
  PASTELERIA: 'La pastelería no lleva origen, tamaño ni gramos.',
  PRECIO: 'Los precios no pueden ser negativos.',
  DESCRIPCION: 'La descripción puede tener hasta 300 caracteres.',
  REPETIDO: 'Ya existe un producto con ese nombre.',
  NO_EXISTE: 'El producto no existe.',
} as const;

const PRECIO_MAXIMO = 1_000_000;

const precio = z
  .number(MENSAJES_PRODUCTO.PRECIO)
  .int(MENSAJES_PRODUCTO.PRECIO)
  .min(0, MENSAJES_PRODUCTO.PRECIO)
  .max(PRECIO_MAXIMO, MENSAJES_PRODUCTO.PRECIO);

/**
 * ProductoInput del panel, ya traducido a las columnas de catalogo.service
 * (origen → variedad, tamanio → tamano, gramosCafe → gramos, ...).
 * En el TP4 estos datos llegaban sin validar: ahora se controlan acá.
 */
export const esquemaProducto = z
  .object({
    // El enum de GraphQL ya llega con el valor interno.
    tipo: z.enum(['espresso', 'filtrado', 'pasteleria'], MENSAJES_CATALOGO.TIPO),
    nombre: z
      .string(MENSAJES_PRODUCTO.NOMBRE)
      .trim()
      .min(2, MENSAJES_PRODUCTO.NOMBRE)
      .max(80, MENSAJES_PRODUCTO.NOMBRE),
    origen: z.enum(ORIGENES, MENSAJES_CATALOGO.ORIGEN).nullish(),
    tamanio: z
      .string(MENSAJES_PRODUCTO.CAFE)
      .trim()
      .min(1, MENSAJES_PRODUCTO.CAFE)
      .max(30, MENSAJES_PRODUCTO.CAFE)
      .nullish(),
    gramosCafe: z
      .number(MENSAJES_PRODUCTO.CAFE)
      .int(MENSAJES_PRODUCTO.CAFE)
      .min(1, MENSAJES_PRODUCTO.CAFE)
      .max(100, MENSAJES_PRODUCTO.CAFE)
      .nullish(),
    precioBase: precio,
    precioPorGramo: precio.nullish(),
    descripcion: z.string(MENSAJES_PRODUCTO.DESCRIPCION).trim().max(300, MENSAJES_PRODUCTO.DESCRIPCION).nullish(),
  })
  .refine(
    (p) => p.tipo !== 'pasteleria' || (p.origen == null && p.tamanio == null && p.gramosCafe == null),
    MENSAJES_PRODUCTO.PASTELERIA
  )
  .refine(
    (p) => p.tipo === 'pasteleria' || (p.origen != null && p.tamanio != null && p.gramosCafe != null),
    MENSAJES_PRODUCTO.CAFE
  )
  .transform((p) => ({
    tipo: p.tipo,
    nombre: p.nombre,
    variedad: p.origen ?? null,
    tamano: p.tamanio ?? null,
    gramos: p.gramosCafe ?? null,
    precio_base: p.precioBase,
    precio_por_gramo: p.precioPorGramo ?? 0,
    descripcion: p.descripcion ?? '',
  }));
