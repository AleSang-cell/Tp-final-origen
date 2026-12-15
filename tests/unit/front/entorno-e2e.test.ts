import { buildSchema, parse, validate } from 'graphql';
import { afterEach, expect, it, vi } from 'vitest';

const preparacion = ['resetear', 'sembrar'] as const;
const documentos = {
  resetear: 'mutation Resetear { resetear }',
  sembrar: 'mutation Sembrar { sembrar }',
};

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  vi.resetModules();
});

it('CA-1: Excluye ambas mutaciones fuera de test', async () => {
  for (const entorno of ['development', 'production']) {
    vi.stubEnv('NODE_ENV', entorno);
    vi.resetModules();
    const { leerEsquema } = await import('../../../src/graphql/servidor');
    const { resolvers } = await import('../../../src/graphql/resolvers');
    const db = await import('../../../src/db');
    const consulta = vi.spyOn(db, 'query');
    const schema = buildSchema(leerEsquema());
    for (const campo of preparacion) {
      expect(resolvers.Mutation).not.toHaveProperty(campo);
      expect(schema.getMutationType()?.getFields()).not.toHaveProperty(campo);
      expect(validate(schema, parse(documentos[campo]))).not.toHaveLength(0);
    }
    expect(consulta).not.toHaveBeenCalled();
    await db.pool.end();
  }
});

it('CA-2: Impide operar sobre PostgreSQL real', async () => {
  vi.stubEnv('NODE_ENV', 'test');
  vi.stubEnv('DB_EN_MEMORIA', '0');
  const db = await import('../../../src/db');
  const inicializar = await import('../../../src/inicializar');
  const restaurar = vi.spyOn(db, 'restaurarBaseEnMemoria').mockImplementation(() => {});
  const sembrar = vi.spyOn(inicializar, 'inicializarBase').mockResolvedValue(undefined);
  const consulta = vi.spyOn(db, 'query').mockRejectedValue(new Error('Acceso inesperado'));
  const { agenteGraphQL } = await import('../../helpers/graphql');
  const agente = agenteGraphQL();
  try {
    for (const campo of preparacion) {
      const r = await agente.consultar(documentos[campo]);
      expect(r.errors?.[0].extensions?.code).toBe('FORBIDDEN');
    }
    expect(restaurar).not.toHaveBeenCalled();
    expect(sembrar).not.toHaveBeenCalled();
    expect(consulta).not.toHaveBeenCalled();
  } finally {
    await db.pool.end();
  }
});

it('CA-3: Restablece y siembra datos reproducibles', async () => {
  vi.stubEnv('NODE_ENV', 'test');
  vi.stubEnv('DB_EN_MEMORIA', '1');
  const { agenteGraphQL } = await import('../../helpers/graphql');
  const { pool, query, enMemoria } = await import('../../../src/db');
  const { inicializarBase } = await import('../../../src/inicializar');
  expect(enMemoria).toBe(true);
  await inicializarBase();
  const agente = agenteGraphQL();
  const datos = async () => ({
    usuarios: (await query('SELECT id, username FROM usuarios ORDER BY id')).rows,
    catalogo: (await query('SELECT id, nombre FROM productos ORDER BY id')).rows,
    mesas: (await query('SELECT numero FROM mesas ORDER BY numero')).rows,
  });
  try {
    const original = await datos();
    expect(original.mesas).toHaveLength(12);
    for (let ciclo = 0; ciclo < 2; ciclo++) {
      expect((await agente.iniciarSesion('admin')).data?.login.id).toBeTruthy();
      const alta = await agente.consultar('mutation Alta { crearPedido(input:{mesaId:4,items:[{productoId:"1",cantidad:2}]}) { id } }');
      expect(alta.errors).toBeUndefined();
      for (const campo of preparacion) {
        const r = await agente.consultar(documentos[campo]);
        expect(r.errors).toBeUndefined();
        expect(r.data?.[campo]).toBe(true);
      }
      expect((await agente.consultar('query Yo { yo { id } }')).data?.yo).toBeNull();
      expect((await query('SELECT id FROM pedidos')).rows).toHaveLength(0);
      expect(await datos()).toEqual(original);
    }
  } finally {
    await pool.end();
  }
});
