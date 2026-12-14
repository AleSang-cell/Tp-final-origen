/**
 * Transiciones de estado de un pedido (spec f1-cola-barra).
 */
import { describe, expect, it } from 'vitest';

import { transicionValida } from '../../src/services/transiciones';

const ESTADOS = ['PENDIENTE', 'EN_PREPARACION', 'LISTO', 'ENTREGADO', 'CANCELADO'] as const;

const PERMITIDAS = [
  'PENDIENTE>EN_PREPARACION', // CA-11
  'EN_PREPARACION>LISTO', // CA-11
  'LISTO>ENTREGADO', // CA-11
  'PENDIENTE>CANCELADO', // CA-12
];

const COMBINACIONES = ESTADOS.flatMap((desde) =>
  ESTADOS.map((hacia) => ({ desde, hacia, valida: PERMITIDAS.includes(`${desde}>${hacia}`) }))
);

describe('transicionValida', () => {
  // Cubre CA-11 a CA-15: las 25 combinaciones.
  it.each(COMBINACIONES)(
    'CA-11 a CA-15: de $desde a $hacia es $valida',
    ({ desde, hacia, valida }) => {
      expect(transicionValida(desde, hacia)).toBe(valida);
    }
  );
});
