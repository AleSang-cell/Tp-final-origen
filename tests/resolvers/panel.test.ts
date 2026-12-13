import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest';

import * as db from '../../src/db';
import { USUARIOS_INICIALES } from '../../src/inicializar';
import { reiniciarIntentos } from '../../src/services/intentos.service';
import { ejecutar, codigoDeError } from '../helpers/graphql';
import { prepararBase, restaurarBase, cerrarBase } from '../helpers/base';

/**
 * F2 · Panel: ABM de productos, cambio de contraseña y resumen de ventas (nivel resolvers).
 * Spec: openspec/changes/f2-panel (CA-2, CA-3, CA-7 a CA-11 y CA-15 a CA-17).
 *
 * Cada test arranca con la base recién sembrada (restaurarBase): así los
 * cambios de productos, contraseñas y pedidos no pasan de un test a otro.
 */

beforeAll(prepararBase);
beforeEach(async () => {
  await restaurarBase();
  reiniciarIntentos();
});
afterAll(cerrarBase);

interface ProductoRespuesta {
  id: string;
  nombre: string;
  tipo?: string;
  tamanio?: string | null;
  gramosCafe?: number | null;
  precio?: number;
  variedad?: { nombre: string } | null;
}

const CREAR = `
  mutation Crear($input: ProductoInput!) {
    crearProducto(input: $input) { id nombre tipo tamanio gramosCafe precio variedad { nombre } }
  }
`;

const ACTUALIZAR = `
  mutation Actualizar($id: ID!, $input: ProductoInput!) {
    actualizarProducto(id: $id, input: $input) { id nombre precio }
  }
`;

const ELIMINAR = `
  mutation Eliminar($id: ID!) {
    eliminarProducto(id: $id) { id nombre }
  }
`;

const MENU = 'query Menu { productos { id nombre precio } }';
const PRODUCTO = 'query Producto($id: ID!) { producto(id: $id) { id nombre } }';

const CAMBIAR_CONTRASENA = 'mutation Cambiar($nueva: String!) { cambiarContrasena(nueva: $nueva) }';

const LOGIN = `
  mutation Login($usuario: String!, $contrasena: String!) {
    login(usuario: $usuario, contrasena: $contrasena) { usuario rol }
  }
`;

const RESUMEN = `
  query Resumen {
    resumenVentas {
      facturado pedidos ticketPromedio
      masVendido { nombre tipo unidades }
      unidadesPorTipo { tipo unidades }
    }
  }
`;

interface Resumen {
  facturado: number;
  pedidos: number;
  ticketPromedio: number;
  masVendido: { nombre: string; tipo: string; unidades: number } | null;
  unidadesPorTipo: { tipo: string; unidades: number }[];
}

/** Los mismos datos que tiene el muffin en la carga inicial. */
const MUFFIN_INPUT = {
  tipo: 'PASTELERIA',
  nombre: 'Muffin de chocolate',
  precioBase: 2500,
  descripcion: 'Muffin recién horneado con chips de chocolate.',
};

async function idDe(nombre: string): Promise<string> {
  const { rows } = await db.query<{ id: number }>('SELECT id FROM productos WHERE nombre = $1', [nombre]);
  if (!rows[0]) throw new Error(`No existe el producto "${nombre}"`);
  return String(rows[0].id);
}

async function nombresDelMenu(): Promise<string[]> {
  const r = await ejecutar<{ productos: ProductoRespuesta[] }>(MENU);
  expect(r.errors).toBeUndefined();
  return r.data?.productos.map((p) => p.nombre) ?? [];
}

function contrasenaDe(username: string): string {
  const usuario = USUARIOS_INICIALES.find((u) => u.username === username);
  if (!usuario) throw new Error(`No existe el usuario de prueba "${username}"`);
  return usuario.password;
}

interface ItemDePrueba {
  nombre: string;
  cantidad: number;
  precioUnitario: number;
}

/** Inserta un pedido con sus ítems directamente en la base. */
async function crearPedido(items: ItemDePrueba[], estado = 'entregado') {
  const total = items.reduce((suma, item) => suma + item.cantidad * item.precioUnitario, 0);
  const { rows } = await db.query<{ id: number }>(
    'INSERT INTO pedidos (estado, total) VALUES ($1, $2) RETURNING id',
    [estado, total]
  );
  const pedidoId = rows[0]?.id;
  for (const item of items) {
    await db.query(
      'INSERT INTO pedido_items (pedido_id, producto_id, cantidad, precio_unitario) VALUES ($1, $2, $3, $4)',
      [pedidoId, Number(await idDe(item.nombre)), item.cantidad, item.precioUnitario]
    );
  }
}

/** Los dos pedidos de CA-15: 2 expresos medianos de Colombia (14720) y un muffin (2500). */
async function pedidosDeCA15() {
  await crearPedido([{ nombre: 'Espresso Mediano Colombia', cantidad: 2, precioUnitario: 7360 }]);
  await crearPedido([{ nombre: 'Muffin de chocolate', cantidad: 1, precioUnitario: 2500 }]);
}

const RESUMEN_CA15: Resumen = {
  facturado: 17220,
  pedidos: 2,
  ticketPromedio: 8610,
  masVendido: { nombre: 'Espresso Mediano Colombia', tipo: 'EXPRESO', unidades: 2 },
  unidadesPorTipo: [
    { tipo: 'EXPRESO', unidades: 2 },
    { tipo: 'PASTELERIA', unidades: 1 },
  ],
};

describe('F2 · Panel: alta, edición y baja de productos', () => {
  it('CA-2: un admin crea un café, con el precio de dominio, y aparece en el menú', async () => {
    const r = await ejecutar<{ crearProducto: ProductoRespuesta }>(
      CREAR,
      {
        input: {
          tipo: 'EXPRESO',
          nombre: 'Espresso Doble Brasil',
          origen: 'Brasil',
          tamanio: 'Doble',
          gramosCafe: 40,
          precioBase: 2500,
          precioPorGramo: 140,
        },
      },
      { como: 'admin' }
    );

    expect(r.errors).toBeUndefined();
    expect(r.data?.crearProducto).toMatchObject({
      nombre: 'Espresso Doble Brasil',
      tipo: 'EXPRESO',
      tamanio: 'Doble',
      gramosCafe: 40,
      precio: 8100,
      variedad: { nombre: 'Brasil' },
    });
    expect(await nombresDelMenu()).toContain('Espresso Doble Brasil');
  });

  it('CA-3: un nombre repetido responde BAD_USER_INPUT', async () => {
    const r = await ejecutar(CREAR, { input: MUFFIN_INPUT }, { como: 'admin' });

    expect(codigoDeError(r)).toBe('BAD_USER_INPUT');
    expect(r.errors?.[0]?.message).toBe('Ya existe un producto con ese nombre.');
  });

  it('CA-7: un admin edita el muffin y el precio sigue al precio base nuevo', async () => {
    const id = await idDe('Muffin de chocolate');

    const r = await ejecutar<{ actualizarProducto: ProductoRespuesta }>(
      ACTUALIZAR,
      { id, input: { ...MUFFIN_INPUT, precioBase: 3000 } },
      { como: 'admin' }
    );

    expect(r.errors).toBeUndefined();
    expect(r.data?.actualizarProducto).toEqual({ id, nombre: 'Muffin de chocolate', precio: 3000 });
  });

  it('CA-8: editar un producto inexistente o dado de baja responde NOT_FOUND', async () => {
    const idTorta = await idDe('Porción de torta selva negra');
    await db.query('UPDATE productos SET activo = false WHERE id = $1', [idTorta]);

    for (const id of ['999999', idTorta]) {
      const r = await ejecutar(ACTUALIZAR, { id, input: MUFFIN_INPUT }, { como: 'admin' });

      expect(codigoDeError(r)).toBe('NOT_FOUND');
      expect(r.errors?.[0]?.message).toBe('El producto no existe.');
    }
    // La edición no reactivó la torta.
    const { rows } = await db.query<{ activo: boolean }>('SELECT activo FROM productos WHERE id = $1', [idTorta]);
    expect(rows[0]?.activo).toBe(false);
  });

  it('CA-9: la baja es lógica: el muffin sale del catálogo pero su fila sigue en la base', async () => {
    const id = await idDe('Muffin de chocolate');

    const r = await ejecutar<{ eliminarProducto: ProductoRespuesta }>(ELIMINAR, { id }, { como: 'admin' });

    expect(r.errors).toBeUndefined();
    expect(r.data?.eliminarProducto).toEqual({ id, nombre: 'Muffin de chocolate' });
    expect(await nombresDelMenu()).not.toContain('Muffin de chocolate');
    const solo = await ejecutar<{ producto: ProductoRespuesta | null }>(PRODUCTO, { id });
    expect(solo.data?.producto).toBeNull();
    const { rows } = await db.query<{ activo: boolean }>('SELECT activo FROM productos WHERE id = $1', [id]);
    expect(rows[0]?.activo).toBe(false);
  });

  it('CA-10: dar de baja un producto inexistente responde NOT_FOUND', async () => {
    const r = await ejecutar(ELIMINAR, { id: '999999' }, { como: 'admin' });

    expect(codigoDeError(r)).toBe('NOT_FOUND');
    expect(r.errors?.[0]?.message).toBe('El producto no existe.');
  });
});

describe('F2 · Panel: cambio de contraseña', () => {
  it('CA-11: valentina cambia su contraseña; la nueva entra y la vieja no', async () => {
    const nueva = 'Origen#Cafe2027!';

    const r = await ejecutar<{ cambiarContrasena: boolean }>(CAMBIAR_CONTRASENA, { nueva }, { como: 'admin' });

    expect(r.errors).toBeUndefined();
    expect(r.data?.cambiarContrasena).toBe(true);

    const conNueva = await ejecutar<{ login: { usuario: string } }>(LOGIN, { usuario: 'valentina', contrasena: nueva });
    expect(conNueva.errors).toBeUndefined();
    expect(conNueva.data?.login.usuario).toBe('valentina');

    const conVieja = await ejecutar(LOGIN, { usuario: 'valentina', contrasena: contrasenaDe('valentina') });
    expect(codigoDeError(conVieja)).toBe('UNAUTHENTICATED');
  });
});

describe('F2 · Panel: resumen de ventas', () => {
  it('CA-15: con ventas devuelve facturado, pedidos, ticket promedio, más vendido y unidades por tipo', async () => {
    await pedidosDeCA15();

    const r = await ejecutar<{ resumenVentas: Resumen }>(RESUMEN, {}, { como: 'admin' });

    expect(r.errors).toBeUndefined();
    expect(r.data?.resumenVentas).toEqual(RESUMEN_CA15);
  });

  it('CA-16: sin pedidos todo vale 0, sin más vendido y sin unidades', async () => {
    const r = await ejecutar<{ resumenVentas: Resumen }>(RESUMEN, {}, { como: 'admin' });

    expect(r.errors).toBeUndefined();
    expect(r.data?.resumenVentas).toEqual({
      facturado: 0,
      pedidos: 0,
      ticketPromedio: 0,
      masVendido: null,
      unidadesPorTipo: [],
    });
  });

  it('CA-17: un pedido cancelado no cambia el resumen', async () => {
    await pedidosDeCA15();
    // Cinco muffins cancelados: si contaran, el muffin sería el más vendido.
    await crearPedido([{ nombre: 'Muffin de chocolate', cantidad: 5, precioUnitario: 2500 }], 'cancelado');

    const r = await ejecutar<{ resumenVentas: Resumen }>(RESUMEN, {}, { como: 'admin' });

    expect(r.errors).toBeUndefined();
    expect(r.data?.resumenVentas).toEqual(RESUMEN_CA15);
  });
});
