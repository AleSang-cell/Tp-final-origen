// @vitest-environment jsdom
/// <reference lib="dom" />
import { readFileSync, readdirSync } from 'node:fs';
import { parse, validate, buildSchema } from 'graphql';
import { expect, it, vi } from 'vitest';
import ts from 'typescript';

const scripts = readdirSync('src/public/js').filter(f => f.endsWith('.js')).map(f =>
  ts.createSourceFile(f, readFileSync('src/public/js/' + f, 'utf8'), ts.ScriptTarget.Latest, true));

function recorrer(nodo: ts.Node, visitar: (n: ts.Node) => void) {
  visitar(nodo);
  nodo.forEachChild(hijo => recorrer(hijo, visitar));
}

it('CA-6: Renderiza datos y errores como texto', async () => {
  for (const archivo of scripts) expect(archivo.text).not.toMatch(/innerHTML\s*[+]?=/);
  const contenido = '<i>prueba</i>';
  const html = readFileSync('src/public/index.html', 'utf8');
  document.body.replaceChildren(...Array.from(new DOMParser().parseFromString(html, 'text/html').body.children));
  vi.stubGlobal('fetch', async (_url: string, init: RequestInit) => Response.json(
    JSON.parse(String(init.body)).operationName === 'Menu'
      ? { errors: [{ message: contenido }] }
      : { data: { yo: null, resenas: [{ autor: contenido, texto: contenido, puntaje: 3 }] } }
  ));
  try {
    await vi.importActual('../../src/public/js/app.js');
    await vi.waitFor(() => {
      for (const id of ['#lista-resenas', '#productos-grid']) {
        expect(document.querySelector(id)?.textContent).toContain(contenido);
        expect(document.querySelector(id + ' i')).toBeNull();
      }
    });
  } finally {
    vi.unstubAllGlobals();
  }
});

it('CA-7: Centraliza el acceso a red', () => {
  const transporte = scripts.filter(f => /\bfetch\s*\(/.test(f.text));
  expect(transporte.map(f => f.fileName)).toEqual(['graphql.js']);
  expect(transporte[0].text).toContain('/api/admin/imagenes');
  expect(transporte[0].text).toContain('/api/csrf-token');
});

it('CA-8: Mantiene las operaciones libres de interpolación', () => {
  const schema = buildSchema(readFileSync('src/graphql/schema.graphql', 'utf8'));
  for (const archivo of scripts.filter(f => f.fileName !== 'graphql.js')) {
    let cantidad = 0;
    recorrer(archivo, n => {
      if (!ts.isPropertyAssignment(n) || n.name.getText() !== 'query') return;
      if (!ts.isStringLiteralLike(n.initializer)) throw new Error('Documento dinámico en ' + archivo.fileName);
      const doc = parse(n.initializer.text);
      expect(validate(schema, doc)).toEqual([]);
      for (const op of doc.definitions) {
        if (op.kind !== 'OperationDefinition') continue;
        expect(op.name?.value).toBeTruthy();
        expect(n.parent.getText()).toContain("operationName: '" + op.name?.value + "'");
        cantidad++;
      }
    });
    expect(cantidad).toBeGreaterThan(0);
  }
});
