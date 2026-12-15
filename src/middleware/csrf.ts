/**
 * Protección anti-CSRF de la subida de imágenes (POST /api/admin/imagenes).
 * GraphQL no usa este token: tiene sus propios controles (spec f3-csrf).
 *
 * Toda petición que cambia estado (POST, PUT, PATCH, DELETE) tiene que traer
 * un token aleatorio que una página de otro sitio no puede conocer:
 *
 *  - Con sesión iniciada, el token se guarda en la sesión (se genera al
 *    loguearse, así que cambia con cada sesión).
 *  - Sin sesión, el token va en una cookie `csrf` httpOnly y sameSite strict,
 *    y la petición tiene que repetirlo (patrón double-submit).
 *
 * El sitio lo pide a GET /api/csrf-token y lo manda en la cabecera
 * X-CSRF-Token. No se acepta en el cuerpo ni en la URL: un token en la URL
 * queda en los logs y en el historial.
 *
 * Como capa extra, si la petición trae cabecera Origin tiene que ser la del
 * propio sitio.
 */

import crypto from 'crypto';
import type { NextFunction, Request, Response } from 'express';

import config from '../config';
import { leerCookies, obtenerSesion } from './sesion';

const COOKIE_CSRF = 'csrf';
const METODOS_SEGUROS = ['GET', 'HEAD', 'OPTIONS'];
/** 32 bytes aleatorios en hexadecimal. */
const FORMATO_TOKEN = /^[0-9a-f]{64}$/;

const opcionesCookieCsrf = {
  httpOnly: true,
  sameSite: 'strict' as const,
  secure: config.nodeEnv === 'production',
  path: '/',
};

function generarTokenCsrf(): string {
  return crypto.randomBytes(32).toString('hex');
}

/** Compara dos tokens en tiempo constante (no filtra cuántos caracteres coinciden). */
function tokensIguales(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  return bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);
}

/** Si viene la cabecera Origin, tiene que ser el propio sitio. */
export function origenPermitido(req: Request): boolean {
  const origen = req.get('origin');
  if (!origen) return true;
  try {
    return new URL(origen).host === req.get('host');
  } catch {
    return false; // "null" (archivo local, iframe sandbox) u otro valor inválido
  }
}

/** GET /api/csrf-token — entrega el token de la sesión o, sin sesión, el de la cookie. */
export function entregarTokenCsrf(req: Request, res: Response): void {
  res.set('Cache-Control', 'no-store');

  const sesion = obtenerSesion(req);
  if (sesion) {
    res.json({ token: sesion.csrfToken });
    return;
  }

  let token = leerCookies(req)[COOKIE_CSRF];
  if (!token || !FORMATO_TOKEN.test(token)) {
    token = generarTokenCsrf();
    res.cookie(COOKIE_CSRF, token, opcionesCookieCsrf);
  }
  res.json({ token });
}

/** Rechaza con 403 las peticiones que cambian estado sin un token válido. */
export function verificarCsrf(req: Request, res: Response, next: NextFunction) {
  if (METODOS_SEGUROS.includes(req.method)) return next();

  const enviado = req.get('x-csrf-token');
  const sesion = obtenerSesion(req);
  const esperado = sesion ? sesion.csrfToken : leerCookies(req)[COOKIE_CSRF];

  if (!origenPermitido(req) || !enviado || !esperado || !tokensIguales(enviado, esperado)) {
    return res.status(403).json({ error: 'Token anti-CSRF inválido o ausente.' });
  }

  next();
}
