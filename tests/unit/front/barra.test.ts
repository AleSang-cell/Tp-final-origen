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
