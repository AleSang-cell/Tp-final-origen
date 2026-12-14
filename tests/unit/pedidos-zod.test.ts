/**
 * Validación de entrada de crearPedido (spec f1-pedidos-crear).
 */
import { describe, expect, it } from 'vitest';

import { validar } from '../../src/graphql/validar';
import { nuevoPedidoSchema } from '../../src/graphql/validaciones/pedidos';

const MSG_CANTIDAD = 'La cantidad debe estar entre 1 y 20';
const MSG_ITEMS = 'El pedido debe tener entre 1 y 20 ítems';

const item = (cantidad: number) => ({ productoId: '1', cantidad });
const conItems = (total: number) => ({ items: Array.from({ length: total }, () => item(1)) });
const conCantidad = (cantidad: number) => ({ items: [item(cantidad)] });

const validarPedido = (entrada: unknown) => () => validar(nuevoPedidoSchema, entrada);

describe('nuevoPedidoSchema', () => {
  it('CA-5: rechaza un pedido sin ítems', () => {
    expect(validarPedido(conItems(0))).toThrow(MSG_ITEMS);
  });

  it('CA-6: rechaza 21 ítems y acepta 20', () => {
    expect(validarPedido(conItems(21))).toThrow(MSG_ITEMS);
    expect(validarPedido(conItems(20))).not.toThrow();
  });

  it('CA-7: rechaza cantidad cero', () => {
    expect(validarPedido(conCantidad(0))).toThrow(MSG_CANTIDAD);
  });

  it('CA-8: rechaza cantidad negativa', () => {
    expect(validarPedido(conCantidad(-3))).toThrow(MSG_CANTIDAD);
  });

  it('CA-9: rechaza cantidad 21 y acepta 20', () => {
    expect(validarPedido(conCantidad(21))).toThrow(MSG_CANTIDAD);
    expect(validarPedido(conCantidad(20))).not.toThrow();
  });
});
