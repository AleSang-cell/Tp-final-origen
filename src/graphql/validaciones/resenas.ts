import { z } from 'zod';

/**
 * Validación de la entrada de las reseñas.
 * Dueño: Gian (Fase 2). Spec: openspec/changes/f2-resenas
 */

export const MENSAJES_RESENAS = {
  TEXTO: 'La reseña debe tener entre 1 y 500 caracteres.',
  PUNTAJE: 'El puntaje debe ser un entero entre 1 y 5.',
} as const;

export const esquemaResena = z.object({
  texto: z
    .string(MENSAJES_RESENAS.TEXTO)
    .trim()
    .min(1, MENSAJES_RESENAS.TEXTO)
    .max(500, MENSAJES_RESENAS.TEXTO),
  puntaje: z
    .number(MENSAJES_RESENAS.PUNTAJE)
    .int(MENSAJES_RESENAS.PUNTAJE)
    .min(1, MENSAJES_RESENAS.PUNTAJE)
    .max(5, MENSAJES_RESENAS.PUNTAJE),
});
