/**
 * Límite de intentos de login para GraphQL (falla 12 del TP4 y complemento de la falla 26).
 * Dueño: Gian (Fase 2). Spec: openspec/changes/f2-sesion
 *
 * Una sola petición GraphQL puede traer varios login con alias, así que el
 * conteo se hace dentro del resolver: cada login que se ejecuta pasa por acá.
 *
 * El resolver reserva el lugar con registrarFallo antes de comparar la
 * contraseña y lo devuelve con devolverIntento si el login es correcto. Así el
 * tope también vale con peticiones simultáneas (spec f3-limpieza-rest).
 *
 * Mismos límites que el TP4: 5 fallos por cuenta (IP + usuario) y 30 por IP,
 * en una ventana de 15 minutos desde el primer fallo. Solo cuentan los
 * intentos fallidos: un login correcto no consume cupo.
 *
 * Los contadores viven en memoria: se pierden al reiniciar el servidor y no se
 * comparten entre instancias. En un proyecto real irían en Redis o en la base.
 */

const VENTANA_MS = 15 * 60 * 1000;
export const LIMITE_POR_CUENTA = 5;
export const LIMITE_POR_IP = 30;

interface Contador {
  fallos: number;
  venceEn: number;
}

const porCuenta = new Map<string, Contador>();
const porIp = new Map<string, Contador>();

type Reloj = () => number;
let ahora: Reloj = Date.now;

/** Reemplaza el reloj (solo para tests). Sin argumento, vuelve a Date.now. */
export function usarReloj(reloj: Reloj = Date.now): void {
  ahora = reloj;
}

/** Borra todos los contadores (solo para tests). */
export function reiniciarIntentos(): void {
  porCuenta.clear();
  porIp.clear();
}

function claveDeCuenta(ip: string, usuario: string): string {
  return `${ip}|${usuario.toLowerCase().slice(0, 64)}`;
}

/** Devuelve el contador si sigue dentro de la ventana; si venció, lo borra. */
function vigente(mapa: Map<string, Contador>, clave: string): Contador | null {
  const contador = mapa.get(clave);
  if (!contador) return null;
  if (ahora() >= contador.venceEn) {
    mapa.delete(clave);
    return null;
  }
  return contador;
}

function sumarFallo(mapa: Map<string, Contador>, clave: string): void {
  const contador = vigente(mapa, clave);
  if (contador) {
    contador.fallos += 1;
  } else {
    mapa.set(clave, { fallos: 1, venceEn: ahora() + VENTANA_MS });
  }
}

/**
 * Resta un fallo si el contador sigue vigente. Si queda en 0 lo borra: si no,
 * conservaría su vencimiento y la ventana del próximo fallo sería más corta.
 */
function restarFallo(mapa: Map<string, Contador>, clave: string): void {
  const contador = vigente(mapa, clave);
  if (!contador) return;
  if (contador.fallos > 0) contador.fallos -= 1;
  if (contador.fallos === 0) mapa.delete(clave);
}

/** true si la cuenta (desde esa IP) o la IP ya agotaron sus intentos. */
export function estaBloqueado(ip: string, usuario: string): boolean {
  const cuenta = vigente(porCuenta, claveDeCuenta(ip, usuario));
  const direccion = vigente(porIp, ip);
  return (cuenta?.fallos ?? 0) >= LIMITE_POR_CUENTA || (direccion?.fallos ?? 0) >= LIMITE_POR_IP;
}

/** Cuenta un intento para la cuenta y para la IP. */
export function registrarFallo(ip: string, usuario: string): void {
  sumarFallo(porCuenta, claveDeCuenta(ip, usuario));
  sumarFallo(porIp, ip);
}

/** Devuelve el lugar de un intento que terminó bien: un login correcto no consume cupo. */
export function devolverIntento(ip: string, usuario: string): void {
  restarFallo(porCuenta, claveDeCuenta(ip, usuario));
  restarFallo(porIp, ip);
}
