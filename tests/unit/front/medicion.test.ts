import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const informe = readFileSync('REST-VS-GRAPHQL.md', 'utf8');
function fila(accion: string) {
  const filas = informe.split('\n').filter(l => l.startsWith('| ' + accion + ' |'));
  expect(filas).toHaveLength(1);
  return filas[0].split('|').slice(1, -1).map(c => c.trim());
}

it('CA-1: Conserva la referencia del TP4', () => {
  for (const [accion, cantidad, ruta] of [
    ['carga', '2', 'GET /api/pedidos'], ['cambio', '3', 'PATCH /api/pedidos/2/estado'],
  ]) {
    const registro = fila('REST · ' + accion);
    expect(registro[4]).toContain('431a478');
    expect(registro[5]).toBe(cantidad);
    expect(registro[6]).toContain(ruta);
    expect(registro[7]).toContain('docs/mediciones/rest-');
  }
});

function comprobar(accion: string) {
  const registro = fila('GraphQL · ' + accion);
  expect(registro[2]).toMatch(/ADMIN/i);
  expect(registro[4]).toMatch(/[0-9a-f]{7,40}/);
  const solicitudes = registro[6].split(', ');
  expect(Number(registro[5])).toBe(solicitudes.length);
  for (const entrada of solicitudes) expect(entrada).toMatch(/POST \/graphql.*\(200\)/);
  return registro[6];
}

it('CA-2: Aísla la carga del listado', () => {
  const carga = comprobar('carga');
  expect(carga).toContain('SesionPanel');
  expect(carga).toContain('PedidosPanel');
  expect(carga).not.toMatch(/ProductosPanel|ResumenVentas|Usuarios|Login/);
});

it('CA-3: Aísla un único cambio de estado', () => {
  const cambio = comprobar('cambio');
  expect(cambio.match(/CambiarEstadoPanel/g)).toHaveLength(1);
  expect(cambio).not.toContain('SesionPanel');
  expect(fila('GraphQL · cambio')[1]).toContain('EN_PREPARACION');
});

it('CA-4: Relaciona cada conteo con una captura distinta', () => {
  const usadas = new Set<string>();
  for (const tecnologia of ['REST', 'GraphQL']) {
    for (const accion of ['carga', 'cambio']) {
      const enlace = fila(tecnologia + ' · ' + accion)[7];
      const ruta = 'docs/mediciones/' + tecnologia.toLowerCase() + '-' +
        (accion === 'carga' ? 'carga-pedidos' : 'cambio-estado') + '.png';
      expect(enlace).toContain('(' + ruta + ')');
      expect(readFileSync(ruta).subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
      usadas.add(ruta);
    }
  }
  expect(usadas.size).toBe(4);
  expect(fila('GraphQL · carga')[4]).toEqual(fila('GraphQL · cambio')[4]);
});

it('CA-5: Explica diferencias verificables por acción', () => {
  for (const dato of ['Cache-Control', 'ETag', 'errors', 'BAD_USER_INPUT', '/api/admin/imagenes', 'Base64', 'CSRF']) {
    expect(informe).toContain(dato);
  }
  for (const accion of ['carga', 'cambio']) {
    const rest = fila('REST · ' + accion)[5];
    const graphql = fila('GraphQL · ' + accion)[5];
    expect(informe).toContain(accion + ' pasó de ' + rest + ' a ' + graphql);
  }
});
