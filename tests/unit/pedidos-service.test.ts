/**
 * Funciones que expone el servicio de pedidos (spec f1-limpieza-pedidos, CA-19).
 */
import { describe, expect, it } from 'vitest';

import * as pedidosService from '../../src/services/pedidos.service';

describe('servicio de pedidos', () => {
  it('CA-19: solo expone las funciones de GraphQL', () => {
    expect(Object.keys(pedidosService).sort()).toEqual([
      'cambiarEstadoValidando',
      'crearDesdeGraphQL',
      'listarCola',
      'obtenerParaSeguimiento',
    ]);
  });
});
