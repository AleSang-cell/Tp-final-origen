import * as db from '../db';
import type { MesaModelo } from '../graphql/modelos';

/** Mesa por su número (1 a 12), que es lo que recibe la API. */
export async function obtenerPorNumero(numero: number): Promise<MesaModelo | null> {
  const { rows } = await db.query<MesaModelo>('SELECT id, numero FROM mesas WHERE numero = $1', [
    numero,
  ]);
  return rows[0] ?? null;
}

/** Mesa por su id de fila (pedidos.mesa_id). */
export async function obtenerPorId(id: number): Promise<MesaModelo | null> {
  const { rows } = await db.query<MesaModelo>('SELECT id, numero FROM mesas WHERE id = $1', [id]);
  return rows[0] ?? null;
}
