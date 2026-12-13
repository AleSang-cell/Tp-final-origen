import { describe, it, expect, beforeAll, afterAll } from 'vitest';

import * as db from '../../src/db';
import { ejecutar, codigoDeError, type Como } from '../helpers/graphql';
import { prepararBase, restaurarBase, cerrarBase } from '../helpers/base';

/**
 * F2 · Seguridad del panel en GraphQL: solo ADMIN (falla 18 del TP4) y la
 * contraseña nueva guardada con bcrypt (falla 14).
 * Spec: openspec/changes/f2-panel (CA-1, CA-13, CA-14 y CA-18).
 */

beforeAll(prepararBase);
afterAll(cerrarBase);

const PRODUCTO_NUEVO = '{ tipo: PASTELERIA, nombre: "Alfajor de maicena", precioBase: 1500 }';

const MUTACIONES_DE_PRODUCTOS = [
  `mutation { crearProducto(input: ${PRODUCTO_NUEVO}) { id } }`,
  `mutation { actualizarProducto(id: "1", input: ${PRODUCTO_NUEVO}) { id } }`,
  'mutation { eliminarProducto(id: "1") { id } }',
];

const CAMBIAR_CONTRASENA = 'mutation Cambiar($nueva: String!) { cambiarContrasena(nueva: $nueva) }';

async function hashDe(username: string): Promise<string> {
  const { rows } = await db.query<{ password: string }>('SELECT password FROM usuarios WHERE username = $1', [username]);
  return rows[0]?.password ?? '';
}

describe('F2 · Seguridad del panel', () => {
  it('CA-1: sin sesión responden UNAUTHENTICATED, con el cliente FORBIDDEN, y no cambia nada', async () => {
    const casos: [Como, string][] = [
      ['anonimo', 'UNAUTHENTICATED'],
      ['cliente', 'FORBIDDEN'],
    ];
    for (const [como, codigo] of casos) {
      for (const operacion of MUTACIONES_DE_PRODUCTOS) {
        const r = await ejecutar(operacion, {}, { como });

        expect(codigoDeError(r)).toBe(codigo);
      }
    }

    const creados = await db.query('SELECT id FROM productos WHERE nombre = $1', ['Alfajor de maicena']);
    expect(creados.rows).toHaveLength(0);
    const { rows } = await db.query<{ nombre: string; activo: boolean }>(
      'SELECT nombre, activo FROM productos WHERE id = 1'
    );
    expect(rows[0]?.activo).toBe(true);
    expect(rows[0]?.nombre).not.toBe('Alfajor de maicena');
  });

  it('CA-13: la contraseña nueva se guarda como hash de bcrypt, nunca en texto', async () => {
    const nueva = 'Origen#Cafe2027!';
    try {
      const r = await ejecutar(CAMBIAR_CONTRASENA, { nueva }, { como: 'admin' });
      expect(r.errors).toBeUndefined();

      const hash = await hashDe('valentina');

      expect(hash.startsWith('$2')).toBe(true);
      expect(hash).not.toContain(nueva);
    } finally {
      await restaurarBase();
    }
  });

  it('CA-14: el cliente no puede cambiar la contraseña y su hash no cambia', async () => {
    const antes = await hashDe('cliente');

    const r = await ejecutar(CAMBIAR_CONTRASENA, { nueva: 'Cliente#Nueva2027' }, { como: 'cliente' });

    expect(codigoDeError(r)).toBe('FORBIDDEN');
    expect(await hashDe('cliente')).toBe(antes);
  });

  it('CA-18: la barista no puede ver el resumen de ventas', async () => {
    const r = await ejecutar('query { resumenVentas { facturado } }', {}, { como: 'barista' });

    expect(codigoDeError(r)).toBe('FORBIDDEN');
  });
});
