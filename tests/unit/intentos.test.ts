import { describe, it, expect, beforeEach, afterEach } from 'vitest';

import * as intentos from '../../src/services/intentos.service';

/**
 * F2 · Sesión: límite de intentos de login (servicio, con reloj falso).
 * Spec: openspec/changes/f2-sesion (CA-9 y CA-10).
 */

const QUINCE_MINUTOS = 15 * 60 * 1000;
let ahora = 0;

beforeEach(() => {
  ahora = 1_000_000;
  intentos.usarReloj(() => ahora);
  intentos.reiniciarIntentos();
});

afterEach(() => {
  intentos.usarReloj();
});

describe('F2 · Sesión: límite de intentos', () => {
  it('CA-9: 30 fallos desde una IP con usuarios distintos bloquean esa IP', () => {
    for (let i = 0; i < 30; i += 1) {
      intentos.registrarFallo('10.0.0.1', `usuario${i}`);
    }

    expect(intentos.estaBloqueado('10.0.0.1', 'otro')).toBe(true);
    expect(intentos.estaBloqueado('10.0.0.2', 'otro')).toBe(false);
  });

  it('CA-9: con 29 fallos la IP todavía no está bloqueada', () => {
    for (let i = 0; i < 29; i += 1) {
      intentos.registrarFallo('10.0.0.1', `usuario${i}`);
    }

    expect(intentos.estaBloqueado('10.0.0.1', 'otro')).toBe(false);
  });

  it('CA-10: el bloqueo de una cuenta vence a los 15 minutos', () => {
    for (let i = 0; i < 5; i += 1) {
      intentos.registrarFallo('10.0.0.1', 'valentina');
    }
    expect(intentos.estaBloqueado('10.0.0.1', 'valentina')).toBe(true);

    ahora += QUINCE_MINUTOS;

    expect(intentos.estaBloqueado('10.0.0.1', 'valentina')).toBe(false);
  });

  it('CA-10: la cuenta se cuenta sin distinguir mayúsculas y por IP', () => {
    for (let i = 0; i < 5; i += 1) {
      intentos.registrarFallo('10.0.0.1', 'Valentina');
    }

    expect(intentos.estaBloqueado('10.0.0.1', 'valentina')).toBe(true);
    expect(intentos.estaBloqueado('10.0.0.2', 'valentina')).toBe(false);
  });
});
