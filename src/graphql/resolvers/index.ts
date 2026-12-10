import config from '../../config';
import type { ResolversDeDominio } from './tipos';
import { resolversEnums } from './enums';
import { resolversPedido } from './pedido.resolvers';
import { resolversMesa } from './mesa.resolvers';
import { resolversProducto } from './producto.resolvers';
import { resolversUsuario } from './usuario.resolvers';
import { resolversResena } from './resena.resolvers';
import { resolversAdmin } from './admin.resolvers';
import { resolversTest } from './test.resolvers';

/**
 * Une los resolvers de todos los dominios en un solo mapa para Apollo.
 *
 * ARCHIVO CONGELADO después de la pieza 0.C: cada dueño edita solo su archivo
 * de dominio. Dos dominios pueden aportar campos al mismo tipo (por ejemplo,
 * Query); si definen el mismo campo, se lanza un error al arrancar.
 */
export function unirResolvers(...dominios: ResolversDeDominio[]): ResolversDeDominio {
  const unidos: ResolversDeDominio = {};
  for (const dominio of dominios) {
    for (const [tipo, campos] of Object.entries(dominio)) {
      // Apollo rechaza un tipo de resolvers que no existe en el esquema,
      // aunque venga vacío: los tipos sin campos no se agregan.
      if (Object.keys(campos).length === 0) continue;
      const actual = unidos[tipo] ?? {};
      for (const campo of Object.keys(campos)) {
        if (campo in actual) {
          throw new Error(`El resolver ${tipo}.${campo} está definido en dos dominios`);
        }
      }
      unidos[tipo] = { ...actual, ...campos };
    }
  }
  return unidos;
}

const dominios: ResolversDeDominio[] = [
  resolversEnums,
  resolversPedido,
  resolversMesa,
  resolversProducto,
  resolversUsuario,
  resolversResena,
  resolversAdmin,
];

// resetear y sembrar solo existen en el entorno de test (consigna).
if (config.nodeEnv === 'test') dominios.push(resolversTest);

export const resolvers = unirResolvers(...dominios);
