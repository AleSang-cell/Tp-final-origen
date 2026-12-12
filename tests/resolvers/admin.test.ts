import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest';

import * as db from '../../src/db';
import { ejecutar, codigoDeError } from '../helpers/graphql';
import { prepararBase, restaurarBase, cerrarBase } from '../helpers/base';

/**
 * F2 · Administración: usuarios, cambiarRol y reportePorOrigen (nivel resolvers).
 * Spec: openspec/changes/f2-admin (CA-3 a CA-6 y CA-8 a CA-10).
 *
 * Los tests piden id y rol de cada usuario y buscan el nombre de usuario en la
 * base: el campo Usuario.usuario es de la spec f2-sesion (otro PR).
 */

beforeAll(prepararBase);
beforeEach(restaurarBase);
afterAll(cerrarBase);

interface UsuarioRespuesta {
  id: string;
  rol: string;
}

interface FilaReporte {
  origen: string;
  unidades: number;
  facturado: number;
}

const REPORTE = `
  query Reporte($desde: String, $hasta: String) {
    reportePorOrigen(desde: $desde, hasta: $hasta) { origen unidades facturado }
  }
`;

const CAMBIAR_ROL = `
  mutation CambiarRol($usuarioId: ID!, $rol: Rol!) {
    cambiarRol(usuarioId: $usuarioId, rol: $rol) { id rol }
  }
`;

async function idDeUsuario(username: string): Promise<string> {
  const { rows } = await db.query<{ id: number }>('SELECT id FROM usuarios WHERE username = $1', [username]);
  if (!rows[0]) throw new Error(`No existe el usuario "${username}"`);
  return String(rows[0].id);
}

async function rolEnLaBase(username: string): Promise<string> {
  const { rows } = await db.query<{ rol: string }>('SELECT rol FROM usuarios WHERE username = $1', [username]);
  return rows[0]?.rol ?? '';
}

interface ItemDePrueba {
  nombre: string;
  cantidad: number;
  precioUnitario: number;
}

/** Inserta un pedido con sus ítems directamente en la base. */
async function crearPedido(items: ItemDePrueba[], opciones: { estado?: string; creadoEn?: string } = {}) {
  const total = items.reduce((suma, item) => suma + item.cantidad * item.precioUnitario, 0);
  const { rows } = await db.query<{ id: number }>(
    'INSERT INTO pedidos (estado, total, creado_en) VALUES ($1, $2, $3) RETURNING id',
    [opciones.estado ?? 'entregado', total, opciones.creadoEn ?? new Date().toISOString()]
  );
  const pedidoId = rows[0]?.id;
  for (const item of items) {
    const producto = await db.query<{ id: number }>('SELECT id FROM productos WHERE nombre = $1', [item.nombre]);
    await db.query(
      'INSERT INTO pedido_items (pedido_id, producto_id, cantidad, precio_unitario) VALUES ($1, $2, $3, $4)',
      [pedidoId, producto.rows[0]?.id, item.cantidad, item.precioUnitario]
    );
  }
}

const EXPRESO_COLOMBIA = { nombre: 'Espresso Mediano Colombia', precioUnitario: 7360 };
const FILTRADO_BRASIL = { nombre: 'Filtrado Mediano Brasil', precioUnitario: 5300 };
const MUFFIN = { nombre: 'Muffin de chocolate', precioUnitario: 2500 };

describe('F2 · Administración: usuarios', () => {
  it('CA-3: un admin lista los usuarios con su rol', async () => {
    const r = await ejecutar<{ usuarios: UsuarioRespuesta[] }>('query { usuarios { id rol } }', {}, { como: 'admin' });

    expect(r.errors).toBeUndefined();
    const rolPorId = new Map(r.data?.usuarios.map((u) => [u.id, u.rol]));
    expect(rolPorId.get(await idDeUsuario('valentina'))).toBe('ADMIN');
    expect(rolPorId.get(await idDeUsuario('cliente'))).toBe('CLIENTE');
  });
});

describe('F2 · Administración: cambiarRol', () => {
  it('CA-4: un admin cambia el rol de otro usuario y queda guardado', async () => {
    const id = await idDeUsuario('cliente');

    const r = await ejecutar<{ cambiarRol: UsuarioRespuesta }>(
      CAMBIAR_ROL,
      { usuarioId: id, rol: 'BARISTA' },
      { como: 'admin' }
    );

    expect(r.errors).toBeUndefined();
    expect(r.data?.cambiarRol).toEqual({ id, rol: 'BARISTA' });
    expect(await rolEnLaBase('cliente')).toBe('barista');
  });

  it('CA-5: un admin no puede cambiar su propio rol', async () => {
    const id = await idDeUsuario('valentina');

    const r = await ejecutar(CAMBIAR_ROL, { usuarioId: id, rol: 'CLIENTE' }, { como: 'admin' });

    expect(codigoDeError(r)).toBe('FORBIDDEN');
    expect(r.errors?.[0]?.message).toBe('No podés cambiar tu propio rol.');
    expect(await rolEnLaBase('valentina')).toBe('admin');
  });

  it('CA-6: un usuario inexistente responde NOT_FOUND', async () => {
    const r = await ejecutar(CAMBIAR_ROL, { usuarioId: '999999', rol: 'MOZO' }, { como: 'admin' });

    expect(codigoDeError(r)).toBe('NOT_FOUND');
    expect(r.errors?.[0]?.message).toBe('El usuario no existe.');
  });
});

describe('F2 · Administración: reportePorOrigen', () => {
  it('CA-8: sin fechas agrupa las ventas por origen y deja afuera la pastelería', async () => {
    await crearPedido([{ ...EXPRESO_COLOMBIA, cantidad: 2 }, { ...MUFFIN, cantidad: 1 }]);
    await crearPedido([{ ...FILTRADO_BRASIL, cantidad: 1 }]);

    const r = await ejecutar<{ reportePorOrigen: FilaReporte[] }>(REPORTE, {}, { como: 'admin' });

    expect(r.errors).toBeUndefined();
    expect(r.data?.reportePorOrigen).toEqual([
      { origen: 'Brasil', unidades: 1, facturado: 5300 },
      { origen: 'Colombia', unidades: 2, facturado: 14720 },
    ]);
  });

  it('CA-9: desde y hasta filtran por fecha, con el día hasta completo', async () => {
    await crearPedido([{ ...EXPRESO_COLOMBIA, cantidad: 1 }], { creadoEn: '2026-12-10T12:00:00Z' });
    await crearPedido([{ ...EXPRESO_COLOMBIA, cantidad: 3 }], { creadoEn: '2026-12-12T23:00:00Z' });

    const r = await ejecutar<{ reportePorOrigen: FilaReporte[] }>(
      REPORTE,
      { desde: '2026-12-11', hasta: '2026-12-12' },
      { como: 'admin' }
    );

    expect(r.data?.reportePorOrigen).toEqual([{ origen: 'Colombia', unidades: 3, facturado: 22080 }]);
  });

  it('CA-10: los pedidos cancelados no cuentan', async () => {
    await crearPedido([{ ...EXPRESO_COLOMBIA, cantidad: 1 }]);
    await crearPedido([{ ...EXPRESO_COLOMBIA, cantidad: 5 }], { estado: 'cancelado' });

    const r = await ejecutar<{ reportePorOrigen: FilaReporte[] }>(REPORTE, {}, { como: 'admin' });

    expect(r.data?.reportePorOrigen).toEqual([{ origen: 'Colombia', unidades: 1, facturado: 7360 }]);
  });
});
