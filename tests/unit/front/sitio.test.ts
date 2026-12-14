// @vitest-environment jsdom
/// <reference lib="dom" />
import { readFileSync } from 'node:fs';
import { buildSchema, parse, validate } from 'graphql';
import { afterEach, expect, it, vi } from 'vitest';

const html = readFileSync('src/public/index.html', 'utf8');
const esquema = buildSchema(readFileSync('src/graphql/schema.graphql', 'utf8'));
type Peticion = { operationName: string; query: string; variables: Record<string, unknown> };
const llamadas: Peticion[] = [];
const respuestas = new Map<string, () => unknown>();
const operaciones = (nombre: string) => llamadas.filter(p => p.operationName === nombre);
const el = <T extends HTMLElement = HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const campo = (selector: string) => el<HTMLInputElement>(selector);
const enviar = (selector: string) => el(selector).dispatchEvent(new Event('submit', { cancelable: true }));
const esperar = () => new Promise(resolve => setTimeout(resolve, 0));
const rechazo = (code: string) => ({ errors: [{ message: '<b>' + code + '</b>', extensions: { code } }] });

async function abrir() {
  vi.resetModules();
  document.body.replaceChildren(...Array.from(new DOMParser().parseFromString(html, 'text/html').body.children));
  vi.stubGlobal('fetch', async (ruta: string, opciones?: RequestInit) => {
    if (ruta !== '/graphql') return Response.json({ productos: [], comentarios: [], pedidos: [], usuarios: [] });
    const peticion: Peticion = JSON.parse(String(opciones?.body));
    llamadas.push(peticion);
    const respuesta = respuestas.get(peticion.operationName);
    return Response.json(respuesta ? await respuesta() : { data: { productos: [], yo: null, resenas: [] } });
  });
  await vi.importActual('../../../src/public/js/app.js');
  await esperar();
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
  localStorage.clear();
  respuestas.clear();
  for (const { query } of llamadas.splice(0)) expect(validate(esquema, parse(query))).toEqual([]);
});

const cafe = { id: '1', nombre: 'Pocillo', tipo: 'EXPRESO', precio: 5740, tamanio: 'Chico',
  variedad: { nombre: 'Colombia', descripcion: 'Frutal' } };

it('CA-1: Filtra el menú sin interpolar valores', async () => {
  respuestas.set('Menu', () => ({ data: { productos: [cafe] } }));
  await abrir();
  expect(operaciones('Menu')[0]?.variables).toEqual({ filtro: {} });
  el('[data-tipo="espresso"]').click();
  campo('#filtro-variedad').value = 'Colombia';
  el('#filtro-variedad').dispatchEvent(new Event('change'));
  const texto = 'café "especial"';
  vi.useFakeTimers();
  campo('#filtro-busqueda').value = texto;
  el('#filtro-busqueda').dispatchEvent(new Event('input'));
  await vi.advanceTimersByTimeAsync(249);
  expect(operaciones('Menu')).toHaveLength(3);
  await vi.advanceTimersByTimeAsync(1);
  const ultima = operaciones('Menu').at(-1)!;
  expect(ultima.variables).toEqual({ filtro: { tipo: 'EXPRESO', origen: 'Colombia', texto } });
  expect(ultima.query).not.toContain(texto);
  expect(ultima.query).not.toContain('gramosCafe');
  for (const clave of ['id', 'nombre', 'tipo', 'precio', 'tamanio', 'variedad', 'descripcion']) {
    expect(ultima.query).toContain(clave);
  }
  expect(el('.product-card').textContent).toContain('Frutal');
  expect(el('.product-price').textContent).toMatch(/5\.?740/);
  expect(el('#resultado-busqueda').textContent).toContain(texto);
});

it('CA-2: Distingue menú vacío y fallo de carga', async () => {
  let resolver!: (respuesta: unknown) => void;
  respuestas.set('Menu', () => new Promise(resolve => { resolver = resolve; }));
  await abrir();
  respuestas.set('Menu', () => ({ data: { productos: [] } }));
  el('[data-tipo="filtrado"]').click();
  await esperar();
  expect(operaciones('Menu').at(-1)?.variables).toEqual({ filtro: { tipo: 'FILTRADO' } });
  expect(el('#productos-grid').textContent).toContain('No encontramos');
  respuestas.set('Menu', () => ({ data: { productos: [{ ...cafe, nombre: 'Torta', tipo: 'PASTELERIA', variedad: null }] } }));
  el('[data-tipo="pasteleria"]').click();
  await esperar();
  resolver({ data: { productos: [cafe] } });
  await esperar();
  expect(el('.product-name').textContent).toBe('Torta');
  expect(el('.tag-origen')).toBeNull();
  respuestas.set('Menu', () => rechazo('BAD_USER_INPUT'));
  el('[data-tipo=""]').click();
  await esperar();
  expect(el('#productos-grid').textContent).toContain('<b>BAD_USER_INPUT</b>');
  expect(el('#productos-grid b')).toBeNull();
});

const persona = { id: '7', usuario: 'Naza', rol: 'CLIENTE' };
async function ingresar() {
  campo('#usuario').value = 'Naza';
  campo('#contrasena').value = ' clave privada ';
  enviar('#form-login');
  await esperar();
}

it('CA-7: Recupera y cierra la sesión', async () => {
  localStorage.setItem('origen.carrito', '[{"id":"4","cantidad":2,"precio":300}]');
  respuestas.set('Yo', () => ({ data: { yo: persona } }));
  await abrir();
  expect(operaciones('Yo')).toHaveLength(1);
  expect(el('#sesion-usuario').textContent).toContain('Naza');
  expect(el('#form-login').hidden).toBe(true);
  respuestas.set('Logout', () => ({ data: { logout: false } }));
  el('#salir').click();
  await esperar();
  expect(el('#sesion-usuario').textContent).toContain('Naza');
  respuestas.set('Logout', () => ({ data: { logout: true } }));
  el('#salir').click();
  await esperar();
  expect(el('#form-login').hidden).toBe(false);
  expect(el('#sesion-usuario').textContent).toBe('');
  respuestas.set('Login', () => ({ data: { login: persona } }));
  await ingresar();
  expect(operaciones('Login')[0].variables).toEqual({ usuario: 'Naza', contrasena: ' clave privada ' });
  expect(el('#sesion-usuario').textContent).toContain('Naza');
  expect(campo('#contrasena').value).toBe('');
  expect(JSON.stringify([localStorage, sessionStorage])).not.toContain('clave privada');
  expect(el('.qty-control span').textContent).toBe('2');
  expect(localStorage.getItem('origen.carrito')).toContain('"cantidad":2');
});

it('CA-8: Informa un ingreso rechazado', async () => {
  await abrir();
  expect(operaciones('Yo')).toHaveLength(1);
  expect(el('#form-login').hidden).toBe(false);
  for (const code of ['BAD_USER_INPUT', 'UNAUTHENTICATED', 'TOO_MANY_REQUESTS']) {
    respuestas.set('Login', () => rechazo(code));
    await ingresar();
    expect(el('#sesion-feedback').textContent).toContain('<b>' + code + '</b>');
    expect(el('#sesion-feedback b')).toBeNull();
    expect(campo('#form-resena button').disabled).toBe(true);
    expect(el('#form-login').hidden).toBe(false);
  }
  expect(operaciones('Login')).toHaveLength(3);
});
