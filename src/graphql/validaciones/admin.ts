import { z } from 'zod';

/**
 * Validación de la entrada de administración.
 * Dueño: Gian (Fase 2). Specs: openspec/changes/f2-admin y f2-panel
 */

export const MENSAJES_ADMIN = {
  ID_USUARIO: 'Id de usuario inválido.',
  FECHA: 'Las fechas deben tener el formato AAAA-MM-DD.',
  RANGO: 'La fecha desde no puede ser posterior a hasta.',
  HOST: 'Servidor no permitido.',
  CONTRASENA: 'La contraseña debe tener entre 12 y 128 caracteres.',
} as const;

const UN_DIA_MS = 24 * 60 * 60 * 1000;

/** true si el texto AAAA-MM-DD es una fecha que existe (descarta 2026-02-30). */
function esFechaReal(texto: string): boolean {
  const fecha = new Date(`${texto}T00:00:00Z`);
  return !Number.isNaN(fecha.getTime()) && fecha.toISOString().slice(0, 10) === texto;
}

const fecha = z
  .string(MENSAJES_ADMIN.FECHA)
  .regex(/^\d{4}-\d{2}-\d{2}$/, MENSAJES_ADMIN.FECHA)
  .refine(esFechaReal, MENSAJES_ADMIN.FECHA);

/**
 * Argumentos de reportePorOrigen, convertidos a límites de fecha (UTC):
 * desde incluido y hasta como el comienzo del día siguiente (excluido), así el
 * día hasta cuenta completo sin hacer aritmética de fechas en SQL.
 */
export const esquemaReporte = z
  .object({
    desde: fecha.nullish(),
    hasta: fecha.nullish(),
  })
  .refine(({ desde, hasta }) => !desde || !hasta || desde <= hasta, MENSAJES_ADMIN.RANGO)
  .transform(({ desde, hasta }) => ({
    desde: desde ? new Date(`${desde}T00:00:00Z`) : undefined,
    hasta: hasta ? new Date(Date.parse(`${hasta}T00:00:00Z`) + UN_DIA_MS) : undefined,
  }));

/** Id de usuario: dígitos, mayor que 0 y dentro del rango de INTEGER. */
export const esquemaCambiarRol = z.object({
  usuarioId: z
    .string(MENSAJES_ADMIN.ID_USUARIO)
    .regex(/^[1-9]\d{0,8}$/, MENSAJES_ADMIN.ID_USUARIO)
    .transform(Number),
  // El enum de GraphQL ya llega validado y con el valor interno.
  rol: z.enum(['admin', 'barista', 'mozo', 'cliente']),
});

/** La lista blanca la controla conexion.service; acá solo se acota el largo. */
export const esquemaProbarConexion = z.object({
  host: z.string(MENSAJES_ADMIN.HOST).max(253, MENSAJES_ADMIN.HOST),
});

/**
 * Contraseña nueva del panel (f2-panel). No se recorta: los espacios cuentan.
 * En el TP4 no tenía largo mínimo; 128 es el mismo máximo que el login.
 */
export const esquemaCambiarContrasena = z.object({
  nueva: z
    .string(MENSAJES_ADMIN.CONTRASENA)
    .min(12, MENSAJES_ADMIN.CONTRASENA)
    .max(128, MENSAJES_ADMIN.CONTRASENA),
});
