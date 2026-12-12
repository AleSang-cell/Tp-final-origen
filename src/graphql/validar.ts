import { z } from 'zod';

import { errorEntrada } from './errores';

/**
 * Validación de la entrada de los resolvers con Zod.
 * Dueño: Gian (pieza 0.B). Spec: openspec/changes/f0b-contrato-graphql
 *
 * Cada regla de Zod del proyecto define su mensaje en castellano. Como red de
 * seguridad se activan los mensajes por defecto de Zod en castellano, que no
 * incluyen el valor recibido. Ningún mensaje se arma con la entrada del usuario.
 *
 * @example
 *   const { cantidad } = validar(esquemaItem, args);
 */

z.config(z.locales.es());

const MENSAJE_GENERICO = 'Los datos enviados no son válidos.';

/**
 * Devuelve la entrada ya validada y tipada. Si no es válida, lanza un único
 * error BAD_USER_INPUT con el mensaje de la primera regla que falla.
 */
export function validar<T extends z.ZodType>(esquema: T, entrada: unknown): z.output<T> {
  const resultado = esquema.safeParse(entrada);
  if (resultado.success) return resultado.data;
  throw errorEntrada(resultado.error.issues[0]?.message ?? MENSAJE_GENERICO);
}
