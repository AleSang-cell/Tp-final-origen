import { z } from 'zod';

/**
 * Validación de la entrada del login.
 * Dueño: Gian (Fase 2). Spec: openspec/changes/f2-sesion
 *
 * El usuario se recorta; la contraseña se usa tal como llega (puede tener espacios).
 */

export const MENSAJES_SESION = {
  FALTAN_DATOS: 'Falta usuario o contraseña.',
  DEMASIADO_LARGO: 'Usuario o contraseña demasiado largos.',
  INCORRECTO: 'Usuario o contraseña incorrectos.',
} as const;

export const esquemaLogin = z.object({
  usuario: z
    .string(MENSAJES_SESION.FALTAN_DATOS)
    .trim()
    .min(1, MENSAJES_SESION.FALTAN_DATOS)
    .max(64, MENSAJES_SESION.DEMASIADO_LARGO),
  contrasena: z
    .string(MENSAJES_SESION.FALTAN_DATOS)
    .min(1, MENSAJES_SESION.FALTAN_DATOS)
    .max(128, MENSAJES_SESION.DEMASIADO_LARGO),
});
