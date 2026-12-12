import { spawn } from 'child_process';

import { errorEntrada } from '../graphql/errores';

/**
 * Prueba de conexión con el proveedor (GraphQL, f2-admin).
 * Dueño: Gian (Fase 2). Spec: openspec/changes/f2-admin
 *
 * Misma corrección que el TP4 (fallas 22 y 23): el host se valida contra una
 * lista blanca ANTES de ejecutar nada, y ping corre sin shell y con los
 * argumentos separados, así que operadores como ; | && no se interpretan.
 * Hasta el cierre, src/routes/admin.routes.ts tiene su propia copia de la lista.
 */

export const HOSTS_PERMITIDOS: readonly string[] = ['proveedor.origen.com', 'localhost', '127.0.0.1'];

/** Ejecuta un programa y resuelve con su código de salida. Se reemplaza en los tests. */
export type Ejecutor = (programa: string, args: string[], opciones: { shell: false }) => Promise<number>;

/** Ejecutor real: spawn sin shell. Si ping no existe o falla, resuelve con -1. */
export const ejecutarPing: Ejecutor = (programa, args, opciones) =>
  new Promise((resolve) => {
    const proceso = spawn(programa, args, opciones);
    proceso.on('error', () => resolve(-1));
    proceso.on('close', (codigo) => resolve(codigo ?? -1));
  });

/** true si el host responde al ping, false si no. Un host fuera de la lista es BAD_USER_INPUT. */
export async function probarConexion(host: string, ejecutar: Ejecutor = ejecutarPing): Promise<boolean> {
  if (!HOSTS_PERMITIDOS.includes(host)) {
    throw errorEntrada('Servidor no permitido.');
  }
  const codigo = await ejecutar('ping', ['-c', '3', host], { shell: false });
  return codigo === 0;
}
