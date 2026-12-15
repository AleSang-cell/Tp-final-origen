// @vitest-environment jsdom
/// <reference lib="dom" />
import { readFileSync } from 'node:fs';
import { buildSchema, parse, validate } from 'graphql';
import { afterEach, expect, it, vi } from 'vitest';
import { calcularCosto, LIMITE_COSTO } from '../../../src/graphql/seguridad';

const schema = buildSchema(readFileSync('src/graphql/schema.graphql', 'utf8'));
type Peticion = { operationName: string; query: string; variables: Record<string, unknown> };
const llamadas: Peticion[] = [];
const respuestas = new Map<string, () => unknown>();
const operaciones = (nombre: string) => llamadas.filter(p => p.operationName === nombre);
const el = (s: string) => document.querySelector<HTMLElement>(s)!;
const esperar = () => vi.advanceTimersByTimeAsync(0);
const rechazo = (code: string) => ({ errors: [{ message: '<b>' + code + '</b>', extensions: { code } }] });
const ficha = (id: string, estado = 'PENDIENTE', hora = '10:00') => ({
  id, estado, creadoEn: '2026-12-10T' + hora + ':00Z', mesa: id === '2' ? null : { numero: 4 },
  items: [{ producto: { nombre: '<i>Café</i>' }, cantidad: 2 }],
});
const lista = { data: { pendientes: [ficha('10')], enPreparacion: [ficha('2','EN_PREPARACION'), ficha('8','EN_PREPARACION','09:59')] } };

async function abrir(rol: string | null = 'BARISTA') {
  vi.resetModules();
  vi.useFakeTimers();
  const html = readFileSync('src/public/barra.html', 'utf8');
  document.body.replaceChildren(...Array.from(new DOMParser().parseFromString(html, 'text/html').body.children));
  respuestas.set('SesionBarra', () => ({ data: { yo: rol ? { usuario: 'Ana', rol } : null } }));
  vi.stubGlobal('fetch', async (ruta: string, init: RequestInit) => {
    const p: Peticion = JSON.parse(String(init.body));
    if (ruta !== '/graphql' || init.method !== 'POST') throw new Error('Transporte incorrecto');
    llamadas.push(p);
    const fn = respuestas.get(p.operationName);
    return Response.json(fn ? await fn() : lista);
  });
  await vi.importActual('../../../src/public/js/barra.js');
  await esperar();
}

afterEach(() => {
  window.dispatchEvent(new Event('pagehide'));
  vi.useRealTimers();
  vi.unstubAllGlobals();
  respuestas.clear();
  for (const p of llamadas.splice(0)) expect(validate(schema, parse(p.query))).toEqual([]);
});

it('CA-1: Exige sesión del personal', async () => {
  await abrir(null);
  expect(el('#ingreso').hidden).toBe(false);
  respuestas.set('LoginBarra', () => ({ data: { login: { usuario: 'Ana', rol: 'CLIENTE' } } }));
  el('#ingreso').dispatchEvent(new Event('submit'));
  await vi.advanceTimersByTimeAsync(20000);
  expect(el('#aviso').textContent).toMatch(/permiso/i);
  expect(llamadas.map(p => p.operationName)).toEqual(['SesionBarra', 'LoginBarra']);
});

it('CA-2: Distingue consulta de operación', async () => {
  for (const rol of ['MOZO', 'ADMIN', 'BARISTA']) {
    await abrir(rol);
    expect(el('#trabajo').hidden).toBe(false);
    expect(el('#identidad').textContent).toContain(rol);
    expect(el('#trabajo').dataset.operar).toBe(String(rol !== 'MOZO'));
    if (rol === 'MOZO') expect(el('#cola button')).toBeNull();
    respuestas.set('LogoutBarra', () => ({ data: { logout: true } }));
    el('#salir').click();
    await esperar();
    const antes = llamadas.length;
    await vi.advanceTimersByTimeAsync(20000);
    expect(llamadas).toHaveLength(antes);
    expect(el('#trabajo').hidden).toBe(true);
    expect(el('#cola').textContent).toBe('');
    window.dispatchEvent(new Event('pagehide'));
  }
});

it('CA-3: Obtiene ambas listas con dos alias', async () => {
  await abrir();
  expect(llamadas.map(p => p.operationName)).toEqual(['SesionBarra', 'ColaBarra']);
  const { query, operationName } = llamadas[1];
  expect(query).toMatch(/pendientes:\s*pedidos\(estado: PENDIENTE/);
  expect(query).toMatch(/enPreparacion:\s*pedidos\(estado: EN_PREPARACION/);
  const costo = calcularCosto({ schema, document: parse(query), operationName });
  expect(costo).toBe(8600);
  expect(costo).toBeLessThanOrEqual(LIMITE_COSTO);
  expect(el('#cola').textContent).toMatch(/Mesa 4/);
  expect(el('#cola').textContent).toContain('Retiro en barra');
  expect(el('#cola').textContent).toContain('2 × <i>Café</i>');
  expect(el('#cola i')).toBeNull();
  expect(el('#cola time').textContent).toMatch(/\d+:\d+/);
});

const orden = () => Array.from(document.querySelectorAll('#cola article'), n => n.getAttribute('data-id'));

it('CA-4: Ordena por fecha e ID en toda la cola', async () => {
  await abrir();
  expect(orden()).toEqual(['8', '2', '10']);
  respuestas.set('ColaBarra', () => ({ data: { pendientes: [], enPreparacion: [
    ...lista.data.enPreparacion, ficha('10', 'EN_PREPARACION'), ficha('10', 'EN_PREPARACION'), ficha('9', 'LISTO'),
  ] } }));
  await vi.advanceTimersByTimeAsync(10000);
  expect(orden()).toEqual(['8', '2', '10']);
});

it('CA-5: Refresca sin superponer lecturas', async () => {
  respuestas.set('ColaBarra', () => ({ data: { pendientes: [], enPreparacion: [] } }));
  await abrir();
  expect(el('#cola').textContent).toMatch(/sin pedidos/i);
  let resolver!: (v: unknown) => void;
  respuestas.set('ColaBarra', () => new Promise(resolve => { resolver = resolve; }));
  await vi.advanceTimersByTimeAsync(9000);
  expect(operaciones('ColaBarra')).toHaveLength(1);
  await vi.advanceTimersByTimeAsync(1000);
  expect(operaciones('ColaBarra')).toHaveLength(2);
  await vi.advanceTimersByTimeAsync(10000);
  expect(operaciones('ColaBarra')).toHaveLength(2);
  window.dispatchEvent(new Event('pagehide'));
  resolver(lista);
  await vi.advanceTimersByTimeAsync(20000);
  expect(orden()).toEqual([]);
  expect(operaciones('ColaBarra')).toHaveLength(2);
});

const avanzar = () => el('[data-id="10"] button').click();
const avance = (estado: string) => ({ data: { cambiarEstadoPedido: { id: '10', estado } } });

it('CA-6: Avanza hasta LISTO y retira la tarjeta', async () => {
  await abrir('ADMIN');
  expect(document.querySelectorAll('[data-id="10"] button')).toHaveLength(1);
  respuestas.set('AvanzarPedido', () => avance('EN_PREPARACION'));
  avanzar();
  await esperar();
  expect(el('[data-id="10"]').textContent).toContain('EN_PREPARACION');
  respuestas.set('AvanzarPedido', () => avance('LISTO'));
  avanzar();
  await esperar();
  expect(orden()).toEqual(['8', '2']);
  expect(operaciones('AvanzarPedido').map(p => p.variables)).toEqual([
    { id: '10', estado: 'EN_PREPARACION' }, { id: '10', estado: 'LISTO' },
  ]);
});

it('CA-7: Evita duplicados y respuestas obsoletas', async () => {
  await abrir();
  for (const estado of ['EN_PREPARACION', 'LISTO']) {
    let resolver!: (v: unknown) => void;
    respuestas.set('ColaBarra', () => new Promise(resolve => { resolver = resolve; }));
    await vi.advanceTimersByTimeAsync(10000);
    respuestas.set('AvanzarPedido', () => avance(estado));
    avanzar();
    avanzar();
    await esperar();
    resolver(lista);
    await esperar();
    if (estado === 'LISTO') expect(orden()).not.toContain('10');
    else expect(el('[data-id="10"]').textContent).toContain(estado);
  }
  expect(operaciones('AvanzarPedido')).toHaveLength(2);
});

it('CA-8: Recupera la cola tras un conflicto o error', async () => {
  await abrir();
  respuestas.set('ColaBarra', () => ({ ...rechazo('ERROR'), data: { pendientes: [], enPreparacion: [] } }));
  await vi.advanceTimersByTimeAsync(10000);
  expect(orden()).toHaveLength(3);
  expect(el('#aviso').textContent).toContain('ERROR');
  respuestas.set('ColaBarra', () => { throw new Error('red'); });
  await vi.advanceTimersByTimeAsync(10000);
  expect(orden()).toHaveLength(3);
  respuestas.set('ColaBarra', () => lista);
  for (const code of ['BAD_USER_INPUT', 'NOT_FOUND']) {
    respuestas.set('AvanzarPedido', () => rechazo(code));
    avanzar();
    await esperar();
    expect(el('#aviso').textContent).toContain('<b>' + code + '</b>');
    expect(el('#aviso b')).toBeNull();
  }
  expect(operaciones('AvanzarPedido')).toHaveLength(2);
  expect(operaciones('ColaBarra')).toHaveLength(5);
});

it('CA-9: Interrumpe el trabajo si vence el permiso', async () => {
  for (const code of ['UNAUTHENTICATED', 'FORBIDDEN']) {
    respuestas.clear();
    await abrir();
    let resolver!: (v: unknown) => void;
    respuestas.set('ColaBarra', () => new Promise(resolve => { resolver = resolve; }));
    await vi.advanceTimersByTimeAsync(10000);
    respuestas.set('AvanzarPedido', () => rechazo(code));
    avanzar();
    await esperar();
    const antes = llamadas.length;
    resolver(lista);
    await vi.advanceTimersByTimeAsync(20000);
    expect(llamadas).toHaveLength(antes);
    expect(el('#trabajo').hidden).toBe(true);
    expect(orden()).toEqual([]);
    window.dispatchEvent(new Event('pagehide'));
  }
});
