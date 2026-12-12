import { describe, it, expect, beforeAll, afterEach, afterAll } from 'vitest';
import fs from 'fs';
import path from 'path';
import request from 'supertest';

import app from '../../src/app';
import config from '../../src/config';
import { USUARIOS_INICIALES } from '../../src/inicializar';
import { prepararBase, cerrarBase } from '../helpers/base';

/**
 * F2 · Subida de imágenes del panel: POST /api/admin/imagenes, la única ruta REST.
 * Spec: openspec/changes/f2-imagenes (CA-1 a CA-9).
 *
 * El login se hace por REST (POST /api/auth/login) para no depender del PR de
 * sesión. Los archivos que se guardan en la carpeta de uploads se borran al
 * terminar cada test.
 */

beforeAll(prepararBase);
afterAll(cerrarBase);

const RUTA = '/api/admin/imagenes';
const FIRMA_PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const UUID_PNG = /^\/uploads\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.png$/;

const creados: string[] = [];

afterEach(() => {
  for (const archivo of creados.splice(0)) {
    fs.rmSync(archivo, { force: true });
  }
});

/** Un PNG de prueba en base64: la firma de PNG y relleno hasta el tamaño pedido. */
function png(bytes: number): string {
  const contenido = Buffer.alloc(bytes);
  FIRMA_PNG.copy(contenido, 0);
  return contenido.toString('base64');
}

/** Agente de Supertest, con sesión del rol pedido (o sin sesión) y su token anti-CSRF. */
async function agenteCon(rol?: 'admin' | 'cliente') {
  const agente = request.agent(app);
  if (rol) {
    const username = rol === 'admin' ? 'valentina' : 'cliente';
    const usuario = USUARIOS_INICIALES.find((u) => u.username === username);
    if (!usuario) throw new Error(`Falta el usuario de prueba ${username}`);
    await agente.post('/api/auth/login').send({ username, password: usuario.password }).expect(200);
  }
  const { body } = await agente.get('/api/csrf-token');
  return { agente, token: String(body.token) };
}

/** Ruta en disco del archivo que devolvió la API, y lo anota para borrarlo después. */
function archivoDe(url: string): string {
  const archivo = path.join(config.uploadsDir, path.basename(url));
  creados.push(archivo);
  return archivo;
}

describe('F2 · Subida de imágenes: contrato', () => {
  it('CA-1: un admin sube un PNG válido y recibe la url y el tamaño', async () => {
    const { agente, token } = await agenteCon('admin');

    const r = await agente.post(RUTA).set('x-csrf-token', token).send({ nombre: 'foto.png', contenidoBase64: png(1024) });

    expect(r.status).toBe(200);
    expect(r.body.url).toMatch(UUID_PNG);
    expect(r.body.bytes).toBe(1024);
    expect(fs.existsSync(archivoDe(r.body.url))).toBe(true);
  });

  it('CA-2: se acepta una imagen de 1,9 MB (el límite del cuerpo es 3 MB)', async () => {
    const { agente, token } = await agenteCon('admin');

    const r = await agente
      .post(RUTA)
      .set('x-csrf-token', token)
      .send({ nombre: 'grande.png', contenidoBase64: png(Math.floor(1.9 * 1024 * 1024)) });

    expect(r.status).toBe(200);
    archivoDe(r.body.url);
  });
});

describe('F2 · Subida de imágenes: acceso', () => {
  it('CA-3: sin sesión responde 401', async () => {
    const { agente, token } = await agenteCon();

    const r = await agente.post(RUTA).set('x-csrf-token', token).send({ nombre: 'foto.png', contenidoBase64: png(1024) });

    expect(r.status).toBe(401);
  });

  it('CA-4: con un rol que no es admin responde 403', async () => {
    const { agente, token } = await agenteCon('cliente');

    const r = await agente.post(RUTA).set('x-csrf-token', token).send({ nombre: 'foto.png', contenidoBase64: png(1024) });

    expect(r.status).toBe(403);
  });

  it('CA-5: sin token anti-CSRF responde 403 y no guarda nada', async () => {
    const { agente } = await agenteCon('admin');
    const antes = fs.existsSync(config.uploadsDir) ? fs.readdirSync(config.uploadsDir).length : 0;

    const r = await agente.post(RUTA).send({ nombre: 'foto.png', contenidoBase64: png(1024) });

    expect(r.status).toBe(403);
    const despues = fs.existsSync(config.uploadsDir) ? fs.readdirSync(config.uploadsDir).length : 0;
    expect(despues).toBe(antes);
  });
});

describe('F2 · Subida de imágenes: validación del archivo', () => {
  it('CA-6: una extensión no permitida se rechaza con 400', async () => {
    const { agente, token } = await agenteCon('admin');
    for (const nombre of ['dibujo.svg', 'pagina.html']) {
      const r = await agente.post(RUTA).set('x-csrf-token', token).send({ nombre, contenidoBase64: png(1024) });

      expect(r.status).toBe(400);
      expect(r.body.error).toBe('Tipo de archivo no permitido. Solo imágenes PNG, JPG, GIF o WEBP.');
    }
  });

  it('CA-7: un .png cuyo contenido no es una imagen se rechaza con 400', async () => {
    const { agente, token } = await agenteCon('admin');
    const html = Buffer.from('<html><script>alert(1)</script></html>').toString('base64');

    const r = await agente.post(RUTA).set('x-csrf-token', token).send({ nombre: 'foto.png', contenidoBase64: html });

    expect(r.status).toBe(400);
    expect(r.body.error).toBe('El contenido del archivo no es una imagen válida.');
  });

  it('CA-8: una imagen de más de 2 MB se rechaza con 413', async () => {
    const { agente, token } = await agenteCon('admin');

    const r = await agente
      .post(RUTA)
      .set('x-csrf-token', token)
      .send({ nombre: 'enorme.png', contenidoBase64: png(Math.floor(2.1 * 1024 * 1024)) });

    expect(r.status).toBe(413);
    expect(r.body.error).toBe('El archivo supera los 2 MB.');
  });

  it('CA-9: el nombre del cliente no llega al disco', async () => {
    const { agente, token } = await agenteCon('admin');

    const r = await agente
      .post(RUTA)
      .set('x-csrf-token', token)
      .send({ nombre: '../../app.png', contenidoBase64: png(1024) });

    expect(r.status).toBe(200);
    expect(r.body.url).toMatch(UUID_PNG);
    expect(fs.existsSync(archivoDe(r.body.url))).toBe(true);
    expect(fs.existsSync(path.resolve(config.uploadsDir, '..', '..', 'app.png'))).toBe(false);
  });
});
