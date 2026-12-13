import { z } from 'zod';

/**
 * Validación de la entrada de los pedidos.
 * Dueño: Kloster (Fase 1). Spec: openspec/changes/f1-pedidos-crear
 *
 * validar() usa el mensaje de la primera regla que falla: cada regla lleva el
 * suyo, fijo, para no devolver nunca el valor recibido.
 */

export const MENSAJES_PEDIDOS = {
  CANTIDAD: 'La cantidad debe estar entre 1 y 20',
  ITEMS: 'El pedido debe tener entre 1 y 20 ítems',
  MESA: 'La mesa indicada no existe',
  PRODUCTO: 'Uno de los productos del pedido no existe',
} as const;

const itemSchema = z.object({
  // ID llega como texto. Hasta 9 cifras para que siempre entre en un INTEGER.
  productoId: z.string().regex(/^\d{1,9}$/, MENSAJES_PEDIDOS.PRODUCTO),
  cantidad: z
    .number()
    .int(MENSAJES_PEDIDOS.CANTIDAD)
    .min(1, MENSAJES_PEDIDOS.CANTIDAD)
    .max(20, MENSAJES_PEDIDOS.CANTIDAD),
});

export const nuevoPedidoSchema = z.object({
  mesaId: z.number().int().positive(MENSAJES_PEDIDOS.MESA).nullish(),
  items: z.array(itemSchema).min(1, MENSAJES_PEDIDOS.ITEMS).max(20, MENSAJES_PEDIDOS.ITEMS),
});

export type NuevoPedidoValidado = z.output<typeof nuevoPedidoSchema>;
