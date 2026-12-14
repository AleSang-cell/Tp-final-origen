// @vitest-environment jsdom
/// <reference lib="dom" />
import { readFileSync } from 'node:fs';
import { afterEach, expect, it, vi } from 'vitest';

const html = readFileSync('src/public/admin.html', 'utf8');
const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a9n8AAAAASUVORK5CYII=';
const ruta = '/api/admin/imagenes';
const csrf = '/api/csrf-token';
const el = (id: string) => document.getElementById(id)!;

async function subir(status: number, token = true) {
  vi.resetModules();
  document.body.replaceChildren(...Array.from(new DOMParser().parseFromString(html, 'text/html').body.children));
  const solicitudes: { url: string; opciones: RequestInit }[] = [];
  vi.stubGlobal('fetch', async (url: string, opciones: RequestInit = {}) => {
    solicitudes.push({ url, opciones });
    if (url === csrf) return Response.json(token ? { token: 'sesion-actual' } : {});
    if (url === ruta) return Response.json(status === 200
      ? { url: '/uploads/prueba.png', bytes: 68 }
      : { error: '<i>Fallo ' + status + '</i>' }, { status });
    if (url === '/graphql') return Response.json({ data: {
      yo: { id: '1', usuario: 'Ana', rol: 'ADMIN' }, productos: [], usuarios: [],
    } });
    return Response.json({ pedidos: [], productos: [], usuarios: [] });
  });
  await vi.importActual('../../../src/public/js/admin.js');
  await vi.waitFor(() => expect(el('vista-panel').hidden).toBe(false));
  const archivo = new File([Uint8Array.from(atob(png), c => c.charCodeAt(0))], 'cafe.png', { type: 'image/png' });
  Object.defineProperty(el('archivo-subida'), 'files', { value: [archivo] });
  for (let i = 0; i < 2; i++) el('form-upload').dispatchEvent(new Event('submit', { cancelable: true }));
  await vi.waitFor(() => expect(document.querySelector('#upload-feedback.is-ok, #upload-feedback.is-error, #login-feedback.is-error:not(:empty)')).not.toBeNull());
  return solicitudes;
}

afterEach(() => { vi.unstubAllGlobals(); });

it('CA-9: Sube la imagen con el token de la sesión', async () => {
  const solicitudes = await subir(200);
  const subida = solicitudes.filter(s => [csrf, ruta].includes(s.url));
  expect(subida.map(s => s.url)).toEqual([csrf, ruta]);
  expect(subida[0].opciones.credentials).toBe('same-origin');
  const op = subida[1].opciones;
  expect(op.method).toBe('POST');
  expect(op.credentials).toBe('same-origin');
  expect(new Headers(op.headers).get('x-csrf-token')).toBe('sesion-actual');
  expect(new Headers(op.headers).get('content-type')).toBe('application/json');
  expect(JSON.parse(String(op.body))).toEqual({ nombre: 'cafe.png', contenidoBase64: png });
  for (const s of solicitudes.filter(s => s.url === '/graphql')) expect(s.opciones.body).not.toContain(png);
  expect(el('upload-feedback').textContent).toContain('/uploads/prueba.png');
  expect(el('upload-feedback').textContent).toContain('68 bytes');
});

it('CA-10: Informa fallos de carga sin duplicarla', async () => {
  const sinToken = await subir(200, false);
  expect(sinToken.filter(s => s.url === ruta)).toHaveLength(0);
  expect(el('upload-feedback').textContent).toMatch(/token/i);
  for (const status of [400, 401, 403, 413]) {
    const solicitudes = await subir(status);
    expect(solicitudes.filter(s => s.url === ruta)).toHaveLength(1);
    const caja = el(status === 401 ? 'login-feedback' : 'upload-feedback');
    expect(caja.textContent).toContain('<i>Fallo ' + status + '</i>');
    expect(caja.querySelector('i')).toBeNull();
    expect(el('vista-login').hidden).toBe(status !== 401);
    expect(el('upload-feedback').classList.contains('is-ok')).toBe(false);
  }
});
