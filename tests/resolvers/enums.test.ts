import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { ApolloServer, type ApolloServerOptionsWithTypeDefs, type BaseContext } from '@apollo/server';

import { resolversEnums } from '../../src/graphql/resolvers/enums';

/**
 * F0.B · Contrato GraphQL: valores internos de los enums (CA-6 a CA-9).
 * Spec: openspec/changes/f0b-contrato-graphql
 *
 * Usa el esquema real con resolvers de prueba que devuelven y reciben los
 * valores que guarda la base, para no depender de los resolvers de dominio.
 */

type ResolversApollo = NonNullable<ApolloServerOptionsWithTypeDefs<BaseContext>['resolvers']>;

const esquema = fs.readFileSync(
  path.join(__dirname, '..', '..', 'src', 'graphql', 'schema.graphql'),
  'utf8'
);

/** Estado que devuelve el resolver de prueba de Query.pedido. */
let estadoDeLaBase = 'abierto';
/** Último argumento estado que recibió el resolver de prueba de Query.pedidos. */
let estadoRecibido: unknown;

const servidor = new ApolloServer({
  typeDefs: esquema,
  resolvers: {
    ...resolversEnums,
    Query: {
      pedido: () => ({ id: 1, estado: estadoDeLaBase, items: [], total: 0, creadoEn: '' }),
      pedidos: (_padre: unknown, args: { estado?: unknown }) => {
        estadoRecibido = args.estado;
        return [];
      },
      yo: () => ({ id: 1, usuario: 'valentina', rol: 'admin' }),
      producto: () => ({ id: 1, tipo: 'espresso', nombre: 'Expreso', precio: 1 }),
    },
  } as ResolversApollo,
});

async function consultar(query: string) {
  const respuesta = await servidor.executeOperation({ query });
  if (respuesta.body.kind !== 'single') throw new Error('Respuesta incremental inesperada');
  return respuesta.body.singleResult;
}

describe('F0.B · Valores internos de los enums', () => {
  it('CA-6: un estado de la base (abierto) sale como PENDIENTE', async () => {
    estadoDeLaBase = 'abierto';

    const r = await consultar('query { pedido(id: 1) { estado } }');

    expect(r.errors).toBeUndefined();
    expect(r.data).toEqual({ pedido: { estado: 'PENDIENTE' } });
  });

  it('CA-7: el argumento EN_PREPARACION llega al resolver como preparando', async () => {
    estadoRecibido = undefined;

    const r = await consultar('query { pedidos(estado: EN_PREPARACION) { id } }');

    expect(r.errors).toBeUndefined();
    expect(estadoRecibido).toBe('preparando');
  });

  it('CA-8: el rol admin sale como ADMIN y el tipo espresso como EXPRESO', async () => {
    const r = await consultar('query { yo { rol } producto(id: 1) { tipo } }');

    expect(r.errors).toBeUndefined();
    expect(r.data).toEqual({ yo: { rol: 'ADMIN' }, producto: { tipo: 'EXPRESO' } });
  });

  it('CA-9: el estado cancelado sale como CANCELADO', async () => {
    estadoDeLaBase = 'cancelado';

    const r = await consultar('query { pedido(id: 1) { estado } }');

    expect(r.errors).toBeUndefined();
    expect(r.data).toEqual({ pedido: { estado: 'CANCELADO' } });
  });
});
