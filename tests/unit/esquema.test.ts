import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { buildSchema, type GraphQLSchema } from 'graphql';

/**
 * F0.B · Contrato GraphQL: esquema SDL (CA-1 a CA-5).
 * Spec: openspec/changes/f0b-contrato-graphql
 */

const RUTA_ESQUEMA = path.join(__dirname, '..', '..', 'src', 'graphql', 'schema.graphql');

function construirEsquema(): GraphQLSchema {
  return buildSchema(fs.readFileSync(RUTA_ESQUEMA, 'utf8'));
}

function camposDe(esquema: GraphQLSchema, tipo: 'Query' | 'Mutation'): string[] {
  const raiz = tipo === 'Query' ? esquema.getQueryType() : esquema.getMutationType();
  return raiz ? Object.keys(raiz.getFields()) : [];
}

describe('F0.B · Esquema SDL', () => {
  it('CA-1: el esquema se construye sin errores', () => {
    expect(() => construirEsquema()).not.toThrow();
  });

  it('CA-2: están todas las queries', () => {
    const queries = camposDe(construirEsquema(), 'Query');

    expect(queries).toEqual(
      expect.arrayContaining([
        'productos',
        'producto',
        'pedido',
        'pedidos',
        'resenas',
        'reportePorOrigen',
        'resumenVentas',
        'usuarios',
        'yo',
      ])
    );
  });

  it('CA-3: están todas las mutaciones', () => {
    const mutaciones = camposDe(construirEsquema(), 'Mutation');

    expect(mutaciones).toEqual(
      expect.arrayContaining([
        'login',
        'logout',
        'crearPedido',
        'cambiarEstadoPedido',
        'crearResena',
        'cambiarRol',
        'probarConexion',
        'crearProducto',
        'actualizarProducto',
        'eliminarProducto',
        'cambiarContrasena',
      ])
    );
  });

  it('CA-4: no hay operaciones de prueba ni de diagnóstico', () => {
    const esquema = construirEsquema();
    const todos = [...camposDe(esquema, 'Query'), ...camposDe(esquema, 'Mutation')];

    expect(todos).not.toContain('resetear');
    expect(todos).not.toContain('sembrar');
    expect(todos.filter((campo) => campo.toLowerCase().includes('diagnostico'))).toEqual([]);
  });

  it('CA-5: productos y pedidos aceptan el argumento limite de tipo Int', () => {
    const query = construirEsquema().getQueryType();
    const limiteDe = (campo: string) =>
      query?.getFields()[campo]?.args.find((arg) => arg.name === 'limite')?.type.toString();

    expect(limiteDe('productos')).toBe('Int');
    expect(limiteDe('pedidos')).toBe('Int');
  });
});
