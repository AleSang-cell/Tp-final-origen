import { describe, it, expect, beforeEach, afterEach } from 'vitest';

import * as intentos from '../../src/services/intentos.service';

/**
 * F3 · Límite de login: un intento devuelto no deja rastro (servicio, con reloj falso).
 * Spec: openspec/changes/f3-limpieza-rest (CA-14).
 */

const IP = '10.0.0.1';
const MINUTO = 60 * 1000;
let minuto = 0;

beforeEach(() => {
  minuto = 0;
  intentos.usarReloj(() => minuto * MINUTO);
  intentos.reiniciarIntentos();
});

afterEach(() => {
  intentos.usarReloj();
});

/** Registra fallos seguidos; cada uno con el usuario que se indique. */
function fallar(veces: number, usuario: (i: number) => string = () => 'valentina'): void {
  for (let i = 0; i < veces; i += 1) intentos.registrarFallo(IP, usuario(i));
}

describe('F3 · Límite de login: devolver un intento', () => {
  it('CA-14: la ventana de la cuenta arranca con el primer fallo, no con un login correcto', () => {
    intentos.registrarFallo(IP, 'valentina');
    intentos.devolverIntento(IP, 'valentina');

    minuto = 14;
    fallar(5);

    minuto = 16;
    expect(intentos.estaBloqueado(IP, 'valentina')).toBe(true);
    minuto = 29;
    expect(intentos.estaBloqueado(IP, 'valentina')).toBe(false);
  });

  it('CA-14: la ventana de la IP también arranca con el primer fallo', () => {
    intentos.registrarFallo(IP, 'valentina');
    intentos.devolverIntento(IP, 'valentina');

    minuto = 14;
    fallar(30, (i) => `usuario${i}`);

    minuto = 16;
    expect(intentos.estaBloqueado(IP, 'otro')).toBe(true);
    minuto = 29;
    expect(intentos.estaBloqueado(IP, 'otro')).toBe(false);
  });

  it('CA-14: devolver un intento que no existe no suma cupo', () => {
    intentos.devolverIntento(IP, 'valentina');

    fallar(4);
    expect(intentos.estaBloqueado(IP, 'valentina')).toBe(false);
    fallar(1);
    expect(intentos.estaBloqueado(IP, 'valentina')).toBe(true);
    fallar(25, (i) => `usuario${i}`);
    expect(intentos.estaBloqueado(IP, 'otro')).toBe(true);
  });

  it('CA-14: devolver un intento vencido no suma cupo', () => {
    fallar(1);
    minuto = 15;
    intentos.devolverIntento(IP, 'valentina');

    fallar(4);
    expect(intentos.estaBloqueado(IP, 'valentina')).toBe(false);
    fallar(1);
    expect(intentos.estaBloqueado(IP, 'valentina')).toBe(true);
    fallar(25, (i) => `usuario${i}`);
    expect(intentos.estaBloqueado(IP, 'otro')).toBe(true);
  });
});
