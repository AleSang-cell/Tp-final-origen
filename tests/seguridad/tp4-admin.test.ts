import { describe, it, expect, beforeAll, afterAll } from 'vitest';

import { ejecutar, codigoDeError, type Como } from '../helpers/graphql';
import { prepararBase, cerrarBase } from '../helpers/base';

/**
 * F2 · Seguridad de la administración en GraphQL: solo ADMIN (fallas 18 y 19
 * del TP4) y prueba de conexión con lista blanca (fallas 22 y 23).
 * Spec: openspec/changes/f2-admin (CA-1, CA-2, CA-13 y CA-14).
 */

beforeAll(prepararBase);
afterAll(cerrarBase);

const OPERACIONES = [
  'query { usuarios { id } }',
  'mutation { cambiarRol(usuarioId: "1", rol: ADMIN) { id } }',
  'query { reportePorOrigen { origen } }',
  'mutation { probarConexion(host: "localhost") }',
];

const PROBAR = 'mutation Probar($host: String!) { probarConexion(host: $host) }';

describe('F2 · Seguridad de la administración', () => {
  it('CA-1: sin sesión, las cuatro operaciones responden UNAUTHENTICATED', async () => {
    for (const operacion of OPERACIONES) {
      const r = await ejecutar(operacion);

      expect(codigoDeError(r)).toBe('UNAUTHENTICATED');
    }
  });

  it('CA-2: con un rol que no es admin, las cuatro operaciones responden FORBIDDEN', async () => {
    const roles: Como[] = ['cliente', 'barista'];
    for (const como of roles) {
      for (const operacion of OPERACIONES) {
        const r = await ejecutar(operacion, {}, { como });

        expect(codigoDeError(r)).toBe('FORBIDDEN');
      }
    }
  });

  it('CA-13: un host fuera de la lista se rechaza', async () => {
    const r = await ejecutar(PROBAR, { host: 'google.com' }, { como: 'admin' });

    expect(codigoDeError(r)).toBe('BAD_USER_INPUT');
    expect(r.errors?.[0]?.message).toBe('Servidor no permitido.');
  });

  it('CA-14: un intento de inyección de comandos se rechaza sin reflejar la entrada', async () => {
    for (const host of ['localhost; cat /etc/passwd', 'localhost && whoami']) {
      const r = await ejecutar(PROBAR, { host }, { como: 'admin' });

      expect(codigoDeError(r)).toBe('BAD_USER_INPUT');
      expect(r.errors?.[0]?.message).toBe('Servidor no permitido.');
    }
  });
});
