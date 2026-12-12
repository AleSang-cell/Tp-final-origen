import type { ResolversDeDominio } from './tipos';

/**
 * Valores internos de los enums: los que guarda la base del TP4.
 * Dueño: Gian (pieza 0.B). Spec: openspec/changes/f0b-contrato-graphql
 *
 * La API publica PENDIENTE, ADMIN o EXPRESO, pero los resolvers y los services
 * reciben y devuelven 'abierto', 'admin' o 'espresso'. Así no hace falta migrar
 * datos. Ejemplo: un argumento estado: EN_PREPARACION llega al resolver como
 * 'preparando', y un pedido con estado 'abierto' sale como PENDIENTE.
 *
 * codegen.ts usa el mismo objeto (enumValues), así los tipos generados
 * coinciden con lo que pasa en tiempo de ejecución.
 */
export const VALORES_INTERNOS = {
  EstadoPedido: {
    PENDIENTE: 'abierto',
    EN_PREPARACION: 'preparando',
    LISTO: 'listo',
    ENTREGADO: 'entregado',
    CANCELADO: 'cancelado',
  },
  Rol: {
    ADMIN: 'admin',
    BARISTA: 'barista',
    MOZO: 'mozo',
    CLIENTE: 'cliente',
  },
  TipoProducto: {
    EXPRESO: 'espresso',
    FILTRADO: 'filtrado',
    PASTELERIA: 'pasteleria',
  },
} as const;

export const resolversEnums: ResolversDeDominio = VALORES_INTERNOS;
