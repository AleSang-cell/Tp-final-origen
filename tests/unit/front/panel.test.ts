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
const pedido = { id: 10, mesa: 2, cliente: 'Ana', estado: 'abierto', total: 100, creado_en: '2026-12-01' };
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
  expect(rutas.filter(r => r === '/api/pedidos')).toHaveLength(1);
  expect(operaciones('Login')).toHaveLength(0);
  await abrir(admin, 'otra');
  expect(el('.tab-panel.is-active').dataset.panel).toBe('resumen');
  for (const rol of ['MOZO', 'BARISTA']) {
    llamadas.length = rutas.length = 0;
    await abrir({ ...admin, rol }, 'usuarios');
    expect(el('.tab-panel.is-active').dataset.panel).toBe('pedidos');
    expect(el('[data-vista="usuarios"]').hidden).toBe(true);
    expect(Boolean(el('.sel-estado'))).toBe(rol === 'BARISTA');
    expect(rutas).toEqual(['/api/pedidos']);
    expect(llamadas.map(p => p.operationName)).toEqual(['SesionPanel']);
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
  expect(el('#tabla-pedidos').textContent).toContain('Ana');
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
