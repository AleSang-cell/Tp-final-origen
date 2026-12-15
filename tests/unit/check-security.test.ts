import { describe, it, expect, afterEach, vi } from 'vitest';
import { execFile } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { promisify } from 'util';

import { CONTROLES, ejecutar, evaluar } from '../../scripts/check-security';

/**
 * F3 · check:security sin REST (CA-1 a CA-17).
 * Spec: openspec/changes/f3-check-security
 *
 * Cada caso trabaja sobre una copia temporal del proyecto, que se borra al
 * terminar: nunca se modifica el repositorio. Los casos escriben en la copia el
 * REST que necesitan, así siguen valiendo después de la limpieza.
 */

const REPO = path.join(__dirname, '..', '..');
const SCRIPT = path.join(REPO, 'scripts', 'check-security.ts');
const RUTAS_REST = ['admin', 'auth', 'comentarios', 'debug', 'pedidos', 'productos', 'reportes'];

const RESOLVERS = 'src/graphql/resolvers';
const VALIDACIONES = 'src/graphql/validaciones';
const DEBUG = 'src/routes/debug.routes.ts';
const DEBUG_PROTEGIDO = `import express from 'express';
import { requiereSesion, requiereRol } from '../middleware/auth';
const router = express.Router();
router.use(requiereSesion, requiereRol('admin'));
router.get('/', (req, res) => { res.json({ version: '1.0.0' }); });
export default router;
`;

// --- Copias del proyecto -----------------------------------------------------

const copias: string[] = [];

afterEach(() => {
  for (const copia of copias.splice(0)) fs.rmSync(copia, { recursive: true, force: true });
  vi.restoreAllMocks();
  vi.resetModules();
});

/** Copia lo que revisa el checklist a una carpeta temporal y devuelve su ruta. */
function copiarProyecto(): string {
  const raiz = fs.mkdtempSync(path.join(os.tmpdir(), 'check-security-'));
  copias.push(raiz);
  for (const ruta of ['src', 'docker-compose.yml', 'Dockerfile']) {
    fs.cpSync(path.join(REPO, ruta), path.join(raiz, ruta), { recursive: true });
  }
  return raiz;
}

const leer = (raiz: string, rel: string): string => fs.readFileSync(path.join(raiz, rel), 'utf8');
const escribir = (raiz: string, rel: string, texto: string): void =>
  fs.writeFileSync(path.join(raiz, rel), texto);

/** Reemplaza un texto en todo el archivo. Falla si no estaba: el caso no probaría nada. */
function reemplazar(raiz: string, rel: string, buscar: string, nuevo: string): void {
  const antes = leer(raiz, rel);
  expect(antes, `${rel} ya no contiene «${buscar}»`).toContain(buscar);
  escribir(raiz, rel, antes.split(buscar).join(nuevo));
}

/** La limpieza de REST, como la define la spec. Sirve también si ya se hizo. */
function aplicarLimpieza(raiz: string): void {
  for (const ruta of RUTAS_REST) fs.rmSync(path.join(raiz, `src/routes/${ruta}.routes.ts`), { force: true });
  fs.rmSync(path.join(raiz, 'src/validacion.ts'), { force: true });

  const importado = new RegExp(`from '\\./routes/(${RUTAS_REST.join('|')})\\.routes'`);
  const montado = new RegExp(`^app\\.use\\('/api/[^']+', (${RUTAS_REST.join('|')})Routes\\)`);
  const lineas = leer(raiz, 'src/app.ts').split('\n');
  escribir(raiz, 'src/app.ts', lineas.filter((l) => !importado.test(l) && !montado.test(l)).join('\n'));
}

/** Copia con la limpieza aplicada. */
function copiaLimpia(): string {
  const raiz = copiarProyecto();
  aplicarLimpieza(raiz);
  return raiz;
}

function montarDiagnostico(raiz: string): void {
  reemplazar(
    raiz,
    'src/app.ts',
    "app.use('/api', rutaNoEncontrada);",
    "app.use('/api/_diagnostico', debugRoutes);\n\napp.use('/api', rutaNoEncontrada);"
  );
}

/** Copia con una ruta REST y el diagnóstico montado, con el contenido indicado. */
function copiaConDiagnostico(debug: string): string {
  const raiz = copiaLimpia();
  escribir(raiz, 'src/routes/pedidos.routes.ts', "import express from 'express';\nexport default express.Router();\n");
  escribir(raiz, DEBUG, debug);
  montarDiagnostico(raiz);
  return raiz;
}

// --- Evaluación --------------------------------------------------------------

function evaluarId(id: string, raiz?: string) {
  const control = CONTROLES.find((c) => c.id === id);
  if (!control) throw new Error(`No existe el control ${id}`);
  return evaluar(control, raiz);
}

/** Los controles que fallan, con su resumen. Vacío si está todo en verde. */
function fallas(raiz?: string): string[] {
  return CONTROLES.map((control) => ({ id: control.id, ...evaluar(control, raiz) }))
    .filter((r) => !r.ok)
    .map((r) => `${r.id}: ${r.resumen}`);
}

describe('F3 · check:security: ejecución', () => {
  it('CA-1: importar el script no lo ejecuta', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    const codigoAntes = process.exitCode;

    vi.resetModules();
    const modulo = await import('../../scripts/check-security');

    expect(log).not.toHaveBeenCalled();
    expect(process.exitCode).toBe(codigoAntes);
    expect(modulo.CONTROLES.length).toBeGreaterThan(0);
    expect(modulo.evaluar).toBeTypeOf('function');
    expect(modulo.ejecutar).toBeTypeOf('function');
  });

  it('CA-2: como programa imprime el checklist y termina con 0', async () => {
    // execFile rechaza si el código de salida no es 0.
    const { stdout } = await promisify(execFile)(process.execPath, ['--import', 'tsx', SCRIPT], { cwd: REPO });

    expect(stdout).toContain('CHECKLIST DE SEGURIDAD');
    expect(stdout).toContain('Todos los controles críticos están cubiertos');
  });

  it('CA-3: un control crítico en falta da código 1', () => {
    vi.spyOn(console, 'log').mockImplementation(() => undefined);
    const raiz = copiarProyecto();
    expect(ejecutar(raiz)).toBe(0);

    reemplazar(raiz, 'src/graphql/servidor.ts', "introspection: entorno !== 'production'", 'introspection: true');

    expect(ejecutar(raiz)).toBe(1);
  });

  it('CA-4: si falta una de dos rutas, el control falla y la nombra', () => {
    const raiz = copiarProyecto();
    fs.rmSync(path.join(raiz, VALIDACIONES, 'sesion.ts'));

    const r = evaluarId('AUTH-12', raiz);

    expect(r.ok).toBe(false);
    expect(r.resumen).toContain(`${VALIDACIONES}/sesion.ts`);
  });
});

describe('F3 · check:security: controles después de REST', () => {
  it('CA-5: en el repositorio todo está en verde', () => {
    expect(fallas()).toEqual([]);
  });

  it('CA-6: después de la limpieza todo está en verde', () => {
    expect(fallas(copiaLimpia())).toEqual([]);
  });

  // [control, archivo, protección, reemplazo]
  const ID_ESTRICTO = String.raw`.regex(/^[1-9]\d{0,8}$/`;
  const CUALQUIER_TEXTO = '.regex(/^.*$/';
  const SIN_PROTECCION: [string, string, string, string][] = [
    ['XSS-04', `${VALIDACIONES}/resenas.ts`, '.max(500, MENSAJES_RESENAS.TEXTO)', ''],
    ['VAL-01', `${VALIDACIONES}/admin.ts`, ID_ESTRICTO, CUALQUIER_TEXTO],
    ['VAL-01', `${VALIDACIONES}/catalogo.ts`, ID_ESTRICTO, CUALQUIER_TEXTO],
    ['VAL-01', `${VALIDACIONES}/pedidos.ts`, String.raw`.regex(/^\d{1,9}$/`, CUALQUIER_TEXTO],
    ['VAL-04', 'src/routes/imagenes.routes.ts', '!EXTENSIONES_PERMITIDAS.includes(extension)', 'false'],
    ['VAL-05', 'src/routes/imagenes.routes.ts', 'buffer.length > TAMANO_MAX', 'false'],
    ['AUTH-04', 'src/services/intentos.service.ts', '(cuenta?.fallos ?? 0) >= LIMITE_POR_CUENTA', 'false'],
    ['AUTH-04', 'src/services/intentos.service.ts', '(direccion?.fallos ?? 0) >= LIMITE_POR_IP', 'false'],
    ['AUTH-11', `${RESOLVERS}/usuario.resolvers.ts`, 'destruirSesion(ctx.req);', ''],
    ['AUTH-12', `${RESOLVERS}/usuario.resolvers.ts`, 'MENSAJES_SESION.INCORRECTO', "'El usuario no existe en el sistema.'"],
    ['AUTH-12', `${VALIDACIONES}/sesion.ts`, "'Usuario o contraseña incorrectos.'", "'La contraseña es incorrecta.'"],
    ['AUTH-14', `${RESOLVERS}/admin.resolvers.ts`, "requiereRol(ctx, 'admin')", "requiereRol(ctx, 'cliente')"],
    ['AUTH-14', `${RESOLVERS}/usuario.resolvers.ts`, "requiereRol(ctx, 'admin')", "requiereRol(ctx, 'cliente')"],
    ['AUTH-15', `${RESOLVERS}/admin.resolvers.ts`, 'usuarioId === admin.id', 'false'],
    ['AUTH-16', `${RESOLVERS}/usuario.resolvers.ts`, 'intentos.estaBloqueado(ip, usuario)', 'false'],
    ['AUTH-16', `${RESOLVERS}/usuario.resolvers.ts`, 'intentos.registrarFallo(ip, usuario);', ''],
    ['CMD-02', 'src/services/conexion.service.ts', 'spawn(programa, args, opciones)', 'ejecutarConShell(programa)'],
    ['CMD-03', 'src/services/conexion.service.ts', '!HOSTS_PERMITIDOS.includes(host)', 'false'],
  ];

  it.each(SIN_PROTECCION)('CA-7: %s falla si en %s se quita «%s»', (id, archivo, proteccion, reemplazo) => {
    const raiz = copiarProyecto();
    expect(evaluarId(id, raiz).ok).toBe(true);

    // La protección queda escrita en un comentario: no tiene que contar.
    reemplazar(raiz, archivo, proteccion, `/* ${proteccion} */ ${reemplazo}`);

    expect(evaluarId(id, raiz).ok).toBe(false);
  });

  it('CA-8: un archivo no tapa la falta en otro', () => {
    const raiz = copiarProyecto();
    reemplazar(raiz, `${RESOLVERS}/producto.resolvers.ts`, "requiereRol(ctx, 'admin');", '');

    const r = evaluarId('AUTH-14', raiz);

    expect(r.ok).toBe(false);
    expect(r.resumen).toContain(`${RESOLVERS}/producto.resolvers.ts`);
  });
});

describe('F3 · check:security: diagnóstico', () => {
  it('CA-9: con rutas REST se tolera protegido, con aviso', () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    const raiz = copiaConDiagnostico(DEBUG_PROTEGIDO);

    const r = evaluarId('CFG-03', raiz);

    expect(r.ok).toBe(true);
    expect(r.resumen).toMatch(/se retira con la limpieza/i);
    // El aviso tiene que verse en la salida, no solo en el resultado.
    expect(ejecutar(raiz)).toBe(0);
    expect(log.mock.calls.flat().join('\n')).toContain(r.resumen);
  });

  it('CA-10: con rutas REST no se tolera desprotegido', () => {
    const sinRol = DEBUG_PROTEGIDO.replace(
      "router.use(requiereSesion, requiereRol('admin'));",
      "// router.use(requiereSesion, requiereRol('admin'));"
    );
    const conEntorno = DEBUG_PROTEGIDO.replace("version: '1.0.0'", 'entorno: process.env');
    expect(sinRol).not.toBe(DEBUG_PROTEGIDO);
    expect(conEntorno).not.toBe(DEBUG_PROTEGIDO);

    expect(evaluarId('CFG-03', copiaConDiagnostico(sinRol)).ok).toBe(false);
    expect(evaluarId('CFG-03', copiaConDiagnostico(conEntorno)).ok).toBe(false);
  });

  it('CA-11: una limpieza que olvida el archivo falla', () => {
    const raiz = copiaLimpia();
    escribir(raiz, DEBUG, DEBUG_PROTEGIDO);

    const r = evaluarId('CFG-03', raiz);

    expect(r.ok).toBe(false);
    expect(r.resumen).toContain(DEBUG);
  });

  it('CA-12: una limpieza que olvida el montaje falla', () => {
    const raiz = copiaLimpia();
    montarDiagnostico(raiz);

    const r = evaluarId('CFG-03', raiz);

    expect(r.ok).toBe(false);
    expect(r.resumen).toContain('src/app.ts');
  });

  it('CA-13: GraphQL nunca tiene diagnóstico', () => {
    const raiz = copiaConDiagnostico(DEBUG_PROTEGIDO);
    // Un comentario del SDL no cuenta; un campo, sí.
    reemplazar(raiz, 'src/graphql/schema.graphql', 'type Query {', '# sin diagnostico\ntype Query {');
    expect(evaluarId('CFG-04', raiz).ok).toBe(true);

    reemplazar(raiz, 'src/graphql/schema.graphql', 'type Query {', 'type Query {\n  diagnostico: String');

    expect(evaluarId('CFG-04', raiz).ok).toBe(false);
  });
});

describe('F3 · check:security: GraphQL y su cliente', () => {
  it('CA-14: la introspección siempre encendida falla', () => {
    const opcion = "introspection: entorno !== 'production',";
    for (const reemplazo of [`introspection: true, // ${opcion}`, `// ${opcion}`]) {
      const raiz = copiarProyecto();
      expect(evaluarId('GQL-01', raiz).ok).toBe(true);
      reemplazar(raiz, 'src/graphql/servidor.ts', opcion, reemplazo);

      expect(evaluarId('GQL-01', raiz).ok, reemplazo).toBe(false);
    }
  });

  it('CA-15: un any escrito a mano falla y se informa su línea', () => {
    const raiz = copiarProyecto();
    const contexto = `${leer(raiz, 'src/graphql/contexto.ts').trimEnd()}\nconst x: any = 1;\n`;
    escribir(raiz, 'src/graphql/contexto.ts', contexto);
    const linea = contexto.split('\n').length - 1;

    const r = evaluarId('GQL-02', raiz);

    expect(r.ok).toBe(false);
    expect(r.resumen).toContain(`src/graphql/contexto.ts:${linea}`);
  });

  it('CA-16: el código generado y los comentarios no cuentan', () => {
    const raiz = copiarProyecto();
    escribir(raiz, 'src/graphql/generado.ts', 'export type Generado = any;\n');
    escribir(raiz, 'src/graphql/contexto.ts', `// nunca usar any\n${leer(raiz, 'src/graphql/contexto.ts')}`);

    expect(evaluarId('GQL-02', raiz).ok).toBe(true);
  });

  it.each(["fetch('/api/salud');", 'new XMLHttpRequest();', "navigator.sendBeacon('/api/salud');"])(
    'CA-17: un acceso a la red fuera del cliente falla: %s',
    (acceso) => {
      const raiz = copiarProyecto();
      expect(evaluarId('GQL-03', raiz).ok).toBe(true);
      escribir(raiz, 'src/public/js/app.js', `${leer(raiz, 'src/public/js/app.js')}\n${acceso}\n`);

      const r = evaluarId('GQL-03', raiz);

      expect(r.ok).toBe(false);
      expect(r.resumen).toContain('src/public/js/app.js');
    }
  );
});
