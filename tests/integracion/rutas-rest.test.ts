import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import fs from 'fs';
import request from 'supertest';

import app from '../../src/app';
import config from '../../src/config';
import { agenteGraphQL } from '../helpers/graphql';
import { prepararBase, cerrarBase } from '../helpers/base';

/**
 * F3 · Qué queda de REST y qué sirve el sitio.
 * Spec: openspec/changes/f3-limpieza-rest (CA-1 a CA-4 y CA-8).
 */

beforeAll(prepararBase);
afterAll(cerrarBase);

const METODOS = ['get', 'post', 'put', 'patch', 'delete'] as const;
const NO_ENCONTRADA = { error: 'Ruta no encontrada.' };
const RUTAS_BORRADAS = [
  'auth/login',
  'auth/logout',
  'auth/yo',
  'productos',
  'productos/1',
  'productos/variedades',
  'pedidos',
  'pedidos/1',
  'pedidos/1/estado',
  'reportes/facturacion',
  'reportes/ventas-por-variedad',
  'comentarios',
  'comentarios/1',
  'admin/usuarios',
  'admin/usuarios/1',
  'admin/productos',
  'admin/cambiar-contrasena',
  'admin/probar-conexion',
  'admin/subir-archivo',
  '_diagnostico',
];

/** Archivos guardados en la carpeta de uploads. */
function archivosSubidos(): string[] {
  return fs.existsSync(config.uploadsDir) ? fs.readdirSync(config.uploadsDir).sort() : [];
}

describe('F3 · Limpieza de REST: qué rutas quedan', () => {
  it.each(RUTAS_BORRADAS)('CA-1: /api/%s responde 404 con cualquier método', async (ruta) => {
    for (const metodo of METODOS) {
      const r = await request(app)[metodo](`/api/${ruta}`);

      expect(r.status, metodo).toBe(404);
      expect(r.body, metodo).toEqual(NO_ENCONTRADA);
    }
  });

  it('CA-2: el cuerpo no se procesa en una ruta que no existe', async () => {
    const r = await request(app).post('/api/pedidos').set('Content-Type', 'application/json').send('{"a":');

    expect(r.status).toBe(404);
    expect(r.body).toEqual(NO_ENCONTRADA);
  });

  it('CA-3: salud y el token CSRF responden solo a GET', async () => {
    const salud = await request(app).get('/api/salud');
    const csrf = await request(app).get('/api/csrf-token');
    expect(salud.status).toBe(200);
    expect(salud.body.ok).toBe(true);
    expect(csrf.status).toBe(200);
    expect(csrf.body.token).toMatch(/^[0-9a-f]{64}$/);

    for (const ruta of ['/api/salud', '/api/csrf-token']) {
      for (const metodo of METODOS.filter((m) => m !== 'get')) {
        const r = await request(app)[metodo](ruta);

        expect(r.status, `${metodo} ${ruta}`).toBe(404);
      }
    }
  });
});

describe('F3 · Limpieza de REST: token anti-CSRF', () => {
  it('CA-4: un token en el cuerpo o en la URL se rechaza', async () => {
    const { http, iniciarSesion } = agenteGraphQL();
    expect((await iniciarSesion('admin')).errors).toBeUndefined();
    const token = String((await http.get('/api/csrf-token')).body.token);
    const firmaPng = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const imagen = { nombre: 'foto.png', contenidoBase64: firmaPng.toString('base64') };
    const antes = archivosSubidos();

    try {
      const enElCuerpo = await http.post('/api/admin/imagenes').send({ ...imagen, _csrf: token });
      const enLaUrl = await http.post(`/api/admin/imagenes?_csrf=${token}`).send(imagen);

      expect([enElCuerpo.status, enLaUrl.status]).toEqual([403, 403]);
      expect(archivosSubidos()).toEqual(antes);
    } finally {
      // Si el control falla, no dejar las imágenes de prueba en la carpeta.
      for (const archivo of archivosSubidos().filter((a) => !antes.includes(a))) {
        fs.rmSync(`${config.uploadsDir}/${archivo}`, { force: true });
      }
    }
  });
});

describe('F3 · Limpieza de REST: el sitio', () => {
  it.each(['/', '/admin.html', '/barra.html'])('CA-8: %s se sirve como HTML', async (pagina) => {
    const r = await request(app).get(pagina);

    expect(r.status).toBe(200);
    expect(r.headers['content-type']).toContain('text/html');
    expect(r.text).toContain('Origen');
  });
});
