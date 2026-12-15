import { describe, it, expect, beforeAll, afterAll, afterEach, vi } from 'vitest';
import fs from 'fs';
import path from 'path';
import express from 'express';
import request from 'supertest';
import type { ApolloServer } from '@apollo/server';
import { buildSchema, isInputObjectType, isInterfaceType, isObjectType } from 'graphql';

import app from '../../src/app';
import * as db from '../../src/db';
import type { Contexto } from '../../src/graphql/contexto';
import { crearServidorApollo, leerEsquema } from '../../src/graphql/servidor';
import type { UsuarioSesion } from '../../src/tipos';
import { prepararBase, cerrarBase } from '../helpers/base';
import { agenteGraphQL, contextoDePrueba } from '../helpers/graphql';

/**
 * F3 · Infraestructura del TP4 sin REST (CA-1 a CA-17): cabeceras, diagnóstico,
 * errores, cookie de sesión y cuenta de la base.
 * Spec: openspec/changes/f3-tp4-infra
 *
 * Son tests de regresión: la protección ya existía. Solo usan rutas que siguen
 * después de la limpieza de REST.
 *
 * CA-16 corre contra el PostgreSQL local, así que este archivo NO puede usar
 * restaurarBase() ni crear, cambiar o borrar datos.
 */

const RAIZ = path.join(__dirname, '..', '..');

let servidorProduccion: ApolloServer<Contexto> | null = null;

beforeAll(prepararBase);

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.resetModules();
});

afterAll(async () => {
  await servidorProduccion?.stop();
  await cerrarBase();
});

/** Lee un archivo del repositorio sin sus comentarios de línea (`#` o `--`). */
function leerSinComentarios(ruta: string, marca: '#' | '--'): string {
  return fs
    .readFileSync(path.join(RAIZ, ruta), 'utf8')
    .split('\n')
    .map((linea) => linea.replace(marca === '#' ? /(^|\s)#.*$/ : /--.*$/, ''))
    .join('\n');
}

/** Separa la Content-Security-Policy en directivas: nombre → valor. */
function directivasCsp(respuesta: request.Response): Map<string, string> {
  const politica = respuesta.headers['content-security-policy'] ?? '';
  return new Map(
    politica
      .split(';')
      .map((directiva: string) => directiva.trim())
      .filter(Boolean)
      .map((directiva: string): [string, string] => {
        const [nombre, ...valores] = directiva.split(/\s+/);
        return [nombre, valores.join(' ')];
      })
  );
}

/** Silencia el log del servidor en los casos que provocan un error a propósito. */
function silenciarErrores(): void {
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
}

describe('F3 · TP4 infraestructura: cabeceras', () => {
  it('CA-1: la página principal lleva las cabeceras de seguridad', async () => {
    const r = await request(app).get('/');

    expect(r.status).toBe(200);
    expect(r.headers['x-content-type-options']).toBe('nosniff');
    expect(r.headers['x-frame-options']).toBe('SAMEORIGIN');
    expect(r.headers['referrer-policy']).toBe('no-referrer');
    expect(r.headers['strict-transport-security']).toBeTruthy();
    expect(r.headers).not.toHaveProperty('x-powered-by');
  });

  it('CA-2: la política solo confía en el propio sitio', async () => {
    const r = await request(app).get('/');
    const csp = directivasCsp(r);

    for (const nombre of ['default-src', 'script-src', 'style-src', 'connect-src', 'base-uri', 'form-action']) {
      expect(csp.get(nombre), nombre).toBe("'self'");
    }
    for (const nombre of ['object-src', 'frame-ancestors']) {
      expect(csp.get(nombre), nombre).toBe("'none'");
    }
    for (const [nombre, valor] of csp) {
      expect(valor, nombre).not.toMatch(/'unsafe-inline'|'unsafe-eval'|\*/);
    }
  });

  it('CA-3: las cabeceras cubren también la API y los archivos subidos', async () => {
    const graphql = await request(app).post('/graphql').send({ query: 'query Salud { __typename }' });
    const salud = await request(app).get('/api/salud');
    const subido = await request(app).get('/uploads/no-existe.png');

    expect([graphql.status, salud.status, subido.status]).toEqual([200, 200, 404]);
    for (const r of [graphql, salud, subido]) {
      expect(r.headers['content-security-policy']).toBeTruthy();
      expect(r.headers['x-content-type-options']).toBe('nosniff');
    }
  });

  it('CA-4: HTTPS se fuerza solo en producción', async () => {
    const enTest = await request(app).get('/');

    vi.resetModules();
    vi.stubEnv('NODE_ENV', 'production');
    const { default: appProduccion } = await import('../../src/app');
    // El mismo módulo que usa esa app: su pool es otro y hay que cerrarlo.
    const { pool } = await import('../../src/db');
    try {
      const enProduccion = await request(appProduccion).get('/');

      expect(directivasCsp(enProduccion).has('upgrade-insecure-requests')).toBe(true);
      expect(directivasCsp(enTest).has('default-src')).toBe(true);
      expect(directivasCsp(enTest).has('upgrade-insecure-requests')).toBe(false);
    } finally {
      await pool.end();
    }
  });
});

describe('F3 · TP4 infraestructura: sin diagnóstico', () => {
  it('CA-5: ningún tipo, campo ni argumento expone datos del servidor', () => {
    const tipos = Object.values(buildSchema(leerEsquema('production')).getTypeMap());
    const nombres = tipos.flatMap((tipo) => {
      if (isObjectType(tipo) || isInterfaceType(tipo)) {
        return [
          tipo.name,
          ...Object.values(tipo.getFields()).flatMap((campo) => [
            campo.name,
            ...campo.args.map((argumento) => argumento.name),
          ]),
        ];
      }
      if (isInputObjectType(tipo)) return [tipo.name, ...Object.keys(tipo.getFields())];
      return [tipo.name];
    });

    expect(nombres).toContain('productos');
    expect(nombres.filter((nombre) => /diagnostic|debug|entorno|config|sistema/i.test(nombre))).toEqual([]);
  });

  it('CA-6: pedir el diagnóstico en producción se rechaza', async () => {
    servidorProduccion = crearServidorApollo('production');
    const r = await servidorProduccion.executeOperation(
      { query: 'query D { diagnostico { entorno } }' },
      { contextValue: await contextoDePrueba('anonimo') }
    );
    if (r.body.kind !== 'single') throw new Error('La API no usa respuestas incrementales');

    expect(r.body.singleResult.errors?.[0]?.extensions?.code).toBe('GRAPHQL_VALIDATION_FAILED');
    expect(r.body.singleResult.data).toBeUndefined();
  });
});

describe('F3 · TP4 infraestructura: errores sin detalle interno', () => {
  it('CA-7: un error real de la base no llega al cliente', async () => {
    silenciarErrores();
    const consulta = vi.spyOn(db.pool, 'query').mockImplementation(() =>
      Promise.reject(new Error('relation "pedidos_x" does not exist'))
    );

    const r = await agenteGraphQL().consultar('query Menu { productos { id } }');

    expect(consulta).toHaveBeenCalled();
    expect(r.errors).toHaveLength(1);
    expect(r.errors?.[0]?.message).toBe('Error interno del servidor.');
    expect(r.errors?.[0]?.extensions).toEqual({ code: 'INTERNAL_SERVER_ERROR' });
    expect(r.respuesta.text).not.toMatch(/pedidos_x|relation|stack|\.ts/);
  });

  it('CA-8: una ruta inexistente de /api no refleja la URL', async () => {
    const r = await request(app).get('/api/%3Cscript%3Ealert(1)%3C%2Fscript%3E');

    expect(r.status).toBe(404);
    expect(r.body).toEqual({ error: 'Ruta no encontrada.' });
  });

  it('CA-9: una página inexistente no devuelve HTML sin escapar', async () => {
    const r = await request(app).get('/%3Cscript%3Ealert(1)%3C%2Fscript%3E');

    expect(r.status).toBe(404);
    expect(r.text).not.toMatch(/<script/i);
  });

  it('CA-10: un JSON ilegible en la ruta de imágenes da un mensaje fijo', async () => {
    silenciarErrores();
    const r = await request(app)
      .post('/api/admin/imagenes')
      .set('Content-Type', 'application/json')
      .send('{"nombre": <script>');

    expect(r.status).toBe(400);
    expect(r.body).toEqual({ error: 'Solicitud inválida.' });
  });
});

describe('F3 · TP4 infraestructura: cookie de sesión', () => {
  /** Set-Cookie de sid que emite el módulo de sesión cargado en un entorno. */
  async function cookieEn(entorno: 'production' | 'development'): Promise<string[]> {
    vi.resetModules();
    vi.stubEnv('NODE_ENV', entorno);
    const { crearSesion } = await import('../../src/middleware/sesion');
    const usuario: UsuarioSesion = { id: 1, username: 'barista', rol: 'barista', nombre: 'Barista' };
    const minima = express();
    minima.get('/', (req, res) => {
      crearSesion(req, res, usuario);
      res.end();
    });

    const r = await request(minima).get('/');
    return atributosDeSid(r);
  }

  /** Partes de la cookie sid: la primera es `sid=<valor>` y el resto, sus atributos. */
  function atributosDeSid(respuesta: request.Response): string[] {
    const cabecera: unknown = respuesta.headers['set-cookie'];
    const cookies = Array.isArray(cabecera) ? cabecera.map(String) : [];
    const sid = cookies.find((cookie) => cookie.startsWith('sid='));
    if (!sid) throw new Error('La respuesta no trae la cookie sid');
    return sid.split(';').map((parte) => parte.trim());
  }

  it('CA-11: en producción la cookie lleva Secure', async () => {
    const cookie = await cookieEn('production');

    expect(cookie).toEqual(expect.arrayContaining(['Secure', 'HttpOnly', 'SameSite=Lax']));
  });

  it('CA-12: fuera de producción la cookie no lleva Secure', async () => {
    const cookie = await cookieEn('development');

    expect(cookie).toEqual(expect.arrayContaining(['HttpOnly', 'SameSite=Lax']));
    expect(cookie).not.toContain('Secure');
  });

  it('CA-13: el identificador de sesión es aleatorio', async () => {
    const ids: string[] = [];
    for (let i = 0; i < 3; i += 1) {
      const r = await agenteGraphQL().iniciarSesion('barista');
      expect(r.errors).toBeUndefined();
      ids.push(atributosDeSid(r.respuesta)[0].slice('sid='.length));
    }

    expect(new Set(ids).size).toBe(3);
    for (const id of ids) expect(id).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe('F3 · TP4 infraestructura: cuenta de la base', () => {
  it('CA-14: la configuración usa la cuenta de la aplicación', async () => {
    const compose = leerSinComentarios('docker-compose.yml', '#');
    const valoresDe = (variable: string) =>
      [...compose.matchAll(new RegExp(`^\\s*${variable}:\\s*(\\S+)\\s*$`, 'gm'))].map(([, valor]) => valor);

    vi.resetModules();
    vi.stubEnv('DB_USER', undefined);
    const { default: config } = await import('../../src/config');

    expect(valoresDe('DB_USER')).toEqual(['origen_app']);
    expect(config.db.user).toBe('origen_app');
    expect(valoresDe('POSTGRES_USER')).toHaveLength(1);
    expect(valoresDe('POSTGRES_USER')).not.toContain('origen_app');
  });

  it('CA-15: el rol se crea sin privilegios', () => {
    const sql = leerSinComentarios('docker/initdb/02-usuario-aplicacion.sql', '--');

    expect(sql).toMatch(/CREATE\s+ROLE\s+origen_app\b/i);
    expect(sql).not.toMatch(
      /SUPERUSER|CREATEDB|CREATEROLE|REPLICATION|BYPASSRLS|ALTER\s+ROLE|GRANT\s+ALL/i
    );
  });

  it.skipIf(db.enMemoria)('CA-16: en PostgreSQL real la cuenta no tiene privilegios', async () => {
    const { rows } = await db.query(
      `SELECT rolsuper, rolcreatedb, rolcreaterole, rolbypassrls
         FROM pg_roles WHERE rolname = current_user`
    );

    expect(rows).toEqual([
      { rolsuper: false, rolcreatedb: false, rolcreaterole: false, rolbypassrls: false },
    ]);
  });

  it('CA-17: los scripts de la base están dentro del contenedor', () => {
    const dockerfile = leerSinComentarios('Dockerfile', '#');
    const compose = leerSinComentarios('docker-compose.yml', '#');

    expect(dockerfile).toMatch(/^COPY\s+docker\/initdb\s+\.\/docker\/initdb\s*$/m);
    expect(compose).toMatch(/^\s*-\s+\.\/docker\/initdb:\/app\/docker\/initdb:ro\s*$/m);
  });
});
