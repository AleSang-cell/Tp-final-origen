// @vitest-environment jsdom
/// <reference lib="dom" />
import { readFileSync } from 'node:fs';
import { buildSchema, parse, validate } from 'graphql';
import { afterEach, expect, it, vi } from 'vitest';

const html = readFileSync('src/public/admin.html', 'utf8');
const esquema = buildSchema(readFileSync('src/graphql/schema.graphql', 'utf8'));
type Peticion = { operationName: string; query: string; variables: Record<string, unknown> };
const rutas: string[] = [];
const admin = { id: '1', usuario: 'Encargada', rol: 'ADMIN' };
const pedido = { id: '10', mesa: { numero: 2 }, estado: 'PENDIENTE', total: 100, creadoEn: '2026-12-01' };
const llamadas: Peticion[] = [];
const respuestas = new Map<string, () => unknown>();
const operaciones = (nombre: string) => llamadas.filter(p => p.operationName === nombre);
const el = <T extends HTMLElement = HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const campo = (selector: string) => el<HTMLInputElement>(selector);
const enviar = (selector: string) => el(selector).dispatchEvent(new Event('submit', { cancelable: true }));
const esperar = () => new Promise(resolve => setTimeout(resolve, 0));
const rechazo = (code: string) => ({ errors: [{ message: '<b>' + code + '</b>', extensions: { code } }] });

async function abrir(persona: typeof admin | null = admin, vista = 'pedidos') {
  history.replaceState(null, '', '/admin.html?vista=' + encodeURIComponent(vista));
  respuestas.set('SesionPanel', () => ({ data: { yo: persona } }));
  vi.resetModules();
  document.body.replaceChildren(...Array.from(new DOMParser().parseFromString(html, 'text/html').body.children));
  vi.stubGlobal('fetch', async (ruta: string, opciones?: RequestInit) => {
    if (ruta !== '/graphql') {
      rutas.push(ruta);
      if (ruta === '/api/auth/yo') return Response.json({}, { status: 401 });
      return Response.json({ productos: [], pedidos: [pedido], usuarios: [] });
    }
    const peticion: Peticion = JSON.parse(String(opciones?.body));
    llamadas.push(peticion);
    if (peticion.operationName === 'PedidosPanel' && !respuestas.has('PedidosPanel')) {
      return Response.json({ data: { pedidos: [pedido] } });
    }
    const respuesta = respuestas.get(peticion.operationName);
    return Response.json(respuesta ? await respuesta() : { data: { yo: null, productos: [], usuarios: [], reportePorOrigen: [] } });
  });
  await vi.importActual('../../../src/public/js/admin.js');
  await esperar();
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
  localStorage.clear();
  rutas.length = 0;
  respuestas.clear();
  for (const { query } of llamadas.splice(0)) expect(validate(esquema, parse(query))).toEqual([]);
});

const cambiar = (selector: string, valor: string) => {
  campo(selector).value = valor;
  el(selector).dispatchEvent(new Event('change', { bubbles: true }));
};

it('CA-1: Restaura la sesión y la vista de pedidos', async () => {
  await abrir();
  expect(operaciones('SesionPanel')).toHaveLength(1);
  expect(operaciones('SesionPanel')[0].query).toMatch(/yo\s*\{\s*id\s+usuario\s+rol/);
  expect(el('#admin-user').textContent).toContain(admin.usuario);
  expect(el('#vista-panel').hidden).toBe(false);
  expect(el('.tab-panel.is-active').dataset.panel).toBe('pedidos');
  expect(operaciones('PedidosPanel')).toHaveLength(1);
  expect(rutas).toEqual([]);
  expect(operaciones('Login')).toHaveLength(0);
  await abrir(admin, 'otra');
  expect(el('.tab-panel.is-active').dataset.panel).toBe('resumen');
  for (const rol of ['MOZO', 'BARISTA']) {
    llamadas.length = rutas.length = 0;
    await abrir({ ...admin, rol }, 'usuarios');
    expect(el('.tab-panel.is-active').dataset.panel).toBe('pedidos');
    expect(el('[data-vista="usuarios"]').hidden).toBe(true);
    expect(Boolean(el('.sel-estado'))).toBe(rol === 'BARISTA');
    expect(rutas).toEqual([]);
    expect(llamadas.map(p => p.operationName)).toEqual(['SesionPanel', 'PedidosPanel']);
  }
  llamadas.length = rutas.length = 0;
  await abrir({ ...admin, rol: 'CLIENTE' });
  expect(el('#vista-panel').hidden).toBe(true);
  expect(rutas).toEqual([]);
  expect(llamadas.map(p => p.operationName)).toEqual(['SesionPanel']);
});

it('CA-2: Inicia y cierra sesión', async () => {
  await abrir(null);
  expect(llamadas.map(p => p.operationName)).toEqual(['SesionPanel']);
  expect(rutas).toEqual([]);
  expect(el('#vista-login').hidden).toBe(false);
  for (const code of ['UNAUTHENTICATED', 'TOO_MANY_REQUESTS']) {
    respuestas.set('Login', () => ({ ...rechazo(code), data: { login: admin } }));
    enviar('#form-login');
    await esperar();
    expect(el('#login-feedback').textContent).toContain(code);
    expect(el('#vista-panel').hidden).toBe(true);
    expect(rutas).toEqual([]);
  }
  respuestas.set('Login', () => ({ data: { login: admin } }));
  campo('#login-usuario').value = admin.usuario;
  campo('#login-password').value = ' con espacios ';
  enviar('#form-login');
  await esperar();
  expect(operaciones('Login')).toHaveLength(3);
  expect(operaciones('Login').at(-1)?.variables).toEqual({ usuario: admin.usuario, contrasena: ' con espacios ' });
  expect(el('#tabla-pedidos tbody td').textContent).toBe('10');
  respuestas.set('Logout', () => ({ data: { logout: true } }));
  el('#btn-logout').click();
  await esperar();
  expect(operaciones('Logout')).toHaveLength(1);
  expect(el('#vista-login').hidden).toBe(false);
  expect(el('#vista-panel').hidden).toBe(true);
  expect(el('#tabla-pedidos').textContent).toBe('');
  expect(document.body.textContent).not.toContain(admin.usuario);
  expect(campo('#login-password').value).toBe('');
});

it('CA-6: Administra roles sin cambiar el propio', async () => {
  const otro = { id: '2', usuario: '<i>Mozo</i>', rol: 'MOZO' };
  respuestas.set('Usuarios', () => ({ data: { usuarios: [admin, otro] } }));
  await abrir();
  expect(operaciones('Usuarios')).toHaveLength(1);
  expect(el('#tabla-usuarios').textContent).toContain(otro.usuario);
  expect(el('#tabla-usuarios i')).toBeNull();
  expect(el('#tabla-usuarios tbody tr:first-child select')).toBeNull();
  respuestas.set('CambiarRol', () => ({ data: { cambiarRol: { ...otro, rol: 'BARISTA' } } }));
  cambiar('.sel-rol', 'BARISTA');
  await esperar();
  expect(operaciones('CambiarRol')[0].variables).toEqual({ usuarioId: '2', rol: 'BARISTA' });
  expect(el('#tabla-usuarios tbody tr:last-child .badge').textContent).toBe('BARISTA');
  for (const code of ['FORBIDDEN', 'NOT_FOUND', 'BAD_USER_INPUT']) {
    respuestas.set('CambiarRol', () => rechazo(code));
    cambiar('.sel-rol', 'ADMIN');
    await esperar();
    expect(campo('.sel-rol').value).toBe('BARISTA');
    expect(el('#usuarios-feedback').textContent).toContain(code);
  }
  respuestas.set('CambiarRol', () => rechazo('UNAUTHENTICATED'));
  cambiar('.sel-rol', 'ADMIN');
  await esperar();
  expect(el('#vista-login').hidden).toBe(false);
  expect(el('#tabla-usuarios').textContent).toBe('');
});

it('CA-7: Consulta ventas por origen', async () => {
  const filas = [{ origen: 'Colombia', unidades: 2, facturado: 8400 }, { origen: 'Brasil', unidades: 1, facturado: 3600 }];
  respuestas.set('Reporte', () => ({ data: { reportePorOrigen: filas } }));
  await abrir();
  el('#btn-reporte-variedad').click();
  await esperar();
  expect(operaciones('Reporte')[0]?.variables).toEqual({});
  expect(document.querySelectorAll('#tabla-ventas tbody tr')).toHaveLength(2);
  cambiar('#reporte-variedad', 'Brasil');
  expect(el('#tabla-ventas').textContent).not.toContain('Colombia');
  expect(el('#tabla-ventas').textContent).toMatch(/Brasil1.*3\.?600/);
  expect(operaciones('Reporte')).toHaveLength(1);
  cambiar('#reporte-desde', '2026-12-01');
  cambiar('#reporte-hasta', '2026-12-31');
  el('#btn-reporte-variedad').click();
  await esperar();
  expect(operaciones('Reporte')[1].variables).toEqual({ desde: '2026-12-01', hasta: '2026-12-31' });
  respuestas.set('Reporte', () => rechazo('BAD_USER_INPUT'));
  el('#btn-reporte-variedad').click();
  await esperar();
  expect(el('#reporte-feedback').textContent).toContain('BAD_USER_INPUT');
  expect(el('#tabla-ventas').textContent).toBe('');
});

it('CA-8: Informa conectividad y retira diagnóstico', async () => {
  await abrir();
  expect(el('#btn-diagnostico')).toBeNull();
  for (const [host, resultado, mensaje] of [
    ['localhost', true, 'Conexión exitosa'],
    ['127.0.0.1', false, 'Sin respuesta'],
    ['otro', null, 'BAD_USER_INPUT'],
  ] as const) {
    respuestas.set('ProbarConexion', () => resultado === null ? rechazo('BAD_USER_INPUT') : { data: { probarConexion: resultado } });
    campo('#conexion-host').value = host;
    enviar('#form-conexion');
    await esperar();
    expect(operaciones('ProbarConexion').at(-1)?.variables).toEqual({ host });
    expect(el('#salida-conexion').textContent).toContain(mensaje);
    expect(el('#salida-conexion').textContent).not.toContain('$ ');
    expect(el('#salida-conexion b')).toBeNull();
  }
  expect(rutas).not.toContain('/api/_diagnostico');
});

const cafe = { id: '8', nombre: 'Doble', tipo: 'EXPRESO', precio: 8100, tamanio: 'Doble', gramosCafe: 40,
  variedad: { nombre: 'Brasil', descripcion: 'Descripción del origen' } };

function completarCafe() {
  cambiar('#p-tipo', 'espresso');
  campo('#p-nombre').value = 'Doble';
  cambiar('#p-variedad', 'Brasil');
  campo('#p-tamano').value = 'Doble';
  campo('#p-gramos').value = '40';
  campo('#p-precio-base').value = '2500';
  campo('#p-precio-gramo').value = '140';
  campo('#p-descripcion').value = 'Notas de cacao';
}

it('CA-11: Guarda y da de baja productos', async () => {
  const productos: (typeof cafe)[] = [];
  respuestas.set('ProductosPanel', () => ({ data: { productos } }));
  respuestas.set('CrearProducto', () => {
    productos.push({ ...cafe });
    return { data: { crearProducto: cafe } };
  });
  await abrir();
  completarCafe();
  enviar('#form-producto');
  await esperar();
  const input = { tipo: 'EXPRESO', nombre: 'Doble', origen: 'Brasil', tamanio: 'Doble', gramosCafe: 40,
    precioBase: 2500, precioPorGramo: 140, descripcion: 'Notas de cacao' };
  expect(operaciones('CrearProducto')[0]?.variables).toEqual({ input });
  expect(el('#tabla-productos').textContent).toMatch(/8\.?100/);
  el('[data-editar="8"]').click();
  completarCafe();
  campo('#p-precio-base').value = '2600';
  campo('#p-confirmar').checked = true;
  for (const code of ['BAD_USER_INPUT', 'NOT_FOUND']) {
    respuestas.set('ActualizarProducto', () => rechazo(code));
    enviar('#form-producto');
    await esperar();
    expect(campo('#producto-id').value).toBe('8');
    expect(campo('#p-precio-base').value).toBe('2600');
    expect(el('#producto-feedback').textContent).toContain(code);
  }
  respuestas.set('ActualizarProducto', () => {
    productos[0].precio = 8200;
    return { data: { actualizarProducto: productos[0] } };
  });
  enviar('#form-producto');
  await esperar();
  expect(operaciones('ActualizarProducto').at(-1)?.variables).toEqual({ id: '8', input: { ...input, precioBase: 2600 } });
  expect(operaciones('CrearProducto')).toHaveLength(1);
  expect(el('#tabla-productos').textContent).toMatch(/8\.?200/);
  vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValue(true);
  respuestas.set('EliminarProducto', () => ({ data: { eliminarProducto: productos.pop() } }));
  el('[data-borrar="8"]').click();
  expect(operaciones('EliminarProducto')).toHaveLength(0);
  el('[data-borrar="8"]').click();
  await esperar();
  expect(operaciones('EliminarProducto')[0].variables).toEqual({ id: '8' });
  expect(operaciones('ProductosPanel')).toHaveLength(4);
  expect(el('#tabla-productos').textContent).not.toContain('Doble');
});

it('CA-14: Respeta los campos del formulario según el tipo', async () => {
  respuestas.set('CrearProducto', () => ({ data: { crearProducto: cafe } }));
  await abrir();
  completarCafe();
  cambiar('#p-tipo', 'filtrado');
  campo('#p-precio-base').value = '0';
  campo('#p-precio-gramo').value = '0';
  enviar('#form-producto');
  await esperar();
  expect(operaciones('CrearProducto')[0]?.variables.input).toEqual({
    tipo: 'FILTRADO', nombre: 'Doble', origen: 'Brasil', tamanio: 'Doble', gramosCafe: 40,
    precioBase: 0, precioPorGramo: 0, descripcion: 'Notas de cacao',
  });
  completarCafe();
  cambiar('#p-tipo', 'pasteleria');
  campo('#p-nombre').value = 'Muffin';
  campo('#p-precio-gramo').value = '';
  enviar('#form-producto');
  await esperar();
  expect(operaciones('CrearProducto')[1].variables.input).toEqual({
    tipo: 'PASTELERIA', nombre: 'Muffin', precioBase: 2500, descripcion: 'Notas de cacao',
  });
});

it('CA-15: Evita perder valores al editar', async () => {
  respuestas.set('ProductosPanel', () => ({ data: { productos: [cafe] } }));
  await abrir();
  expect(el('[data-editar="8"]')).not.toBeNull();
  el('[data-editar="8"]').click();
  expect(campo('#p-tamano').value).toBe('Doble');
  for (const id of ['#p-precio-base', '#p-precio-gramo', '#p-descripcion']) expect(campo(id).value).toBe('');
  expect(campo('#p-confirmar').checked).toBe(false);
  enviar('#form-producto');
  campo('#p-precio-base').value = '0';
  enviar('#form-producto');
  await esperar();
  expect(operaciones('ActualizarProducto')).toHaveLength(0);
  expect(el('#producto-feedback').textContent).toMatch(/confirm/i);
  respuestas.set('ActualizarProducto', () => ({ data: { actualizarProducto: cafe } }));
  campo('#p-confirmar').checked = true;
  enviar('#form-producto');
  await esperar();
  expect(operaciones('ActualizarProducto')[0].variables.input).toMatchObject({ precioBase: 0 });
});

it('CA-12: Cambia la contraseña de la sesión', async () => {
  await abrir();
  const nueva = ' 1234567890 ';
  for (const valor of ['a'.repeat(11), 'a'.repeat(129)]) {
    campo('#nueva-password').value = valor;
    enviar('#form-password');
    await esperar();
    expect(campo('#nueva-password').value).toBe(valor);
  }
  campo('#nueva-password').value = nueva;
  respuestas.set('CambiarContrasena', () => rechazo('BAD_USER_INPUT'));
  enviar('#form-password');
  await esperar();
  expect(operaciones('CambiarContrasena').map(p => p.variables)).toEqual([{ nueva }]);
  expect(campo('#nueva-password').value).toBe(nueva);
  expect(el('#password-feedback').textContent).toContain('BAD_USER_INPUT');
  for (const resultado of [false, true]) {
    respuestas.set('CambiarContrasena', () => ({ data: { cambiarContrasena: resultado } }));
    enviar('#form-password');
    await esperar();
    expect(campo('#nueva-password').value).toBe(resultado ? '' : nueva);
    expect(el('#vista-panel').hidden).toBe(false);
    expect(JSON.stringify([localStorage, sessionStorage])).not.toContain(nueva);
    expect(document.body.textContent).not.toContain(nueva);
  }
});

it('CA-13: Comparte el resumen de ventas', async () => {
  const resumen = { facturado: 17220, pedidos: 2, ticketPromedio: 8610,
    masVendido: { nombre: 'Pocillo', tipo: 'EXPRESO', unidades: 2 },
    unidadesPorTipo: [{ tipo: 'EXPRESO', unidades: 2 }, { tipo: 'PASTELERIA', unidades: 1 }] };
  respuestas.set('ResumenVentas', () => ({ data: { resumenVentas: resumen } }));
  await abrir();
  el('[data-vista="reportes"]').click();
  expect(operaciones('ResumenVentas')).toHaveLength(1);
  expect(rutas.some(r => r.startsWith('/api/reportes'))).toBe(false);
  for (const id of ['#kpis', '#kpis-reportes']) {
    const texto = el(id).textContent;
    expect(texto).toMatch(/17\.?220/);
    expect(texto).toMatch(/8\.?610/);
    expect(texto).toContain('Pocillo');
    expect(texto).toContain('PASTELERIA');
  }
  respuestas.set('ResumenVentas', () => ({ data: { resumenVentas: {
    facturado: 0, pedidos: 0, ticketPromedio: 0, masVendido: null, unidadesPorTipo: [],
  } } }));
  el('#btn-refrescar').click();
  await esperar();
  expect(operaciones('ResumenVentas')).toHaveLength(2);
  for (const id of ['#kpis', '#kpis-reportes']) {
    expect(el(id).textContent).toContain('0');
    expect(el(id).textContent).toContain('—');
    expect(el(id).textContent).not.toMatch(/Pocillo|PASTELERIA|undefined|null/);
  }
});

it('CA-3: Muestra la lista sin pedir ítems', async () => {
  respuestas.set('PedidosPanel', () => ({ data: { pedidos: [pedido, { ...pedido, id: '11', mesa: null }] } }));
  await abrir();
  const op = operaciones('PedidosPanel')[0];
  expect(op.query).not.toContain('items');
  expect(op.query).toContain('creadoEn');
  expect(el('#tabla-pedidos').textContent).toContain('Retiro en barra');
  expect(el('#tabla-pedidos').textContent).toContain('2026');
  respuestas.set('PedidosPanel', () => ({ data: { pedidos: [] } }));
  el('#btn-refrescar').click();
  await esperar();
  expect(el('#tabla-pedidos').textContent).toContain('No hay pedidos');
  respuestas.set('PedidosPanel', () => rechazo('FORBIDDEN'));
  el('#btn-refrescar').click();
  await esperar();
  expect(el('#panel-feedback').textContent).toContain('FORBIDDEN');
});

it('CA-4: Cambia solo el pedido elegido', async () => {
  respuestas.set('PedidosPanel', () => ({ data: { pedidos: [pedido, { ...pedido, id: '11' }] } }));
  respuestas.set('CambiarEstadoPanel', () => ({ data: { cambiarEstadoPedido: { id: '10', estado: 'EN_PREPARACION' } } }));
  await abrir();
  cambiar('[data-pedido="10"]', 'EN_PREPARACION');
  expect(campo('[data-pedido="10"]').disabled).toBe(true);
  cambiar('[data-pedido="10"]', 'EN_PREPARACION');
  await esperar();
  expect(operaciones('CambiarEstadoPanel').map(p => p.variables)).toEqual([{ id: '10', estado: 'EN_PREPARACION' }]);
  expect(operaciones('PedidosPanel')).toHaveLength(1);
  expect(campo('[data-pedido="11"]').value).toBe('PENDIENTE');
  for (const tabla of ['#tabla-pedidos', '#tabla-ultimos']) {
    expect(el(tabla + ' tbody').textContent).toContain('EN_PREPARACION');
  }
});

it('CA-5: Evita cambios inválidos y recupera la fila', async () => {
  await abrir();
  cambiar('.sel-estado', 'LISTO');
  expect(operaciones('CambiarEstadoPanel')).toHaveLength(0);
  for (const code of ['BAD_USER_INPUT', 'FORBIDDEN', 'NOT_FOUND']) {
    respuestas.set('CambiarEstadoPanel', () => rechazo(code));
    cambiar('.sel-estado', 'CANCELADO');
    await esperar();
    expect(el('#panel-feedback').textContent).toContain('<b>' + code + '</b>');
    expect(campo('.sel-estado').value).toBe('PENDIENTE');
  }
  expect(operaciones('CambiarEstadoPanel')).toHaveLength(3);
  expect(operaciones('PedidosPanel')).toHaveLength(4);
});
