import { z } from 'zod';

/**
 * Validación de la entrada del catálogo.
 * Dueño: Gian (Fase 2). Spec: openspec/changes/f2-catalogo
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
