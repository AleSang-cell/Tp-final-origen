import type { CodegenConfig } from '@graphql-codegen/cli';

import { VALORES_INTERNOS } from './src/graphql/resolvers/enums';

/**
 * GraphQL Code Generator: genera src/graphql/generado.ts desde el esquema.
 * Dueño: Gian (pieza 0.B). Spec: openspec/changes/f0b-contrato-graphql
 *
 * El archivo generado NO se versiona (.gitignore). Después de clonar o de
 * cambiar el esquema, correr `npm run codegen` antes de `npm run typecheck`.
 * Los resolvers lo importan siempre con `import type`: así tsx, Vitest y
 * Docker no lo necesitan en tiempo de ejecución.
 */
const config: CodegenConfig = {
  overwrite: true,
  schema: 'src/graphql/schema.graphql',
  generates: {
    'src/graphql/generado.ts': {
      plugins: ['typescript', 'typescript-resolvers'],
      config: {
        useTypeImports: true,
        // Enums como uniones de texto: solo tipos, nada que exista en tiempo de ejecución.
        enumsAsTypes: true,
        // Los argumentos y los padres usan los valores que guarda la base.
        enumValues: VALORES_INTERNOS,
        contextType: './contexto#Contexto',
        mappers: {
          Producto: './modelos#ProductoModelo',
          Pedido: './modelos#PedidoModelo',
          ItemPedido: './modelos#ItemPedidoModelo',
          Mesa: './modelos#MesaModelo',
          Resena: './modelos#ResenaModelo',
          Usuario: './modelos#UsuarioModelo',
        },
        // La base devuelve ids numéricos; los argumentos llegan como texto.
        scalars: {
          ID: { input: 'string', output: 'string | number' },
        },
      },
    },
  },
};

export default config;
