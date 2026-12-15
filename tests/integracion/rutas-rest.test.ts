import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';

import app from '../../src/app';
import { prepararBase, cerrarBase } from '../helpers/base';

/**
 * F3 · Qué queda de REST y qué sirve el sitio.
 * Spec: openspec/changes/f3-limpieza-rest (CA-1 a CA-4 y CA-8).
 */

beforeAll(prepararBase);
afterAll(cerrarBase);

describe('F3 · Limpieza de REST: el sitio', () => {
  it.each(['/', '/admin.html', '/barra.html'])('CA-8: %s se sirve como HTML', async (pagina) => {
    const r = await request(app).get(pagina);

    expect(r.status).toBe(200);
    expect(r.headers['content-type']).toContain('text/html');
    expect(r.text).toContain('Origen');
  });
});
