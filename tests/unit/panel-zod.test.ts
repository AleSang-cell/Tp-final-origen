import { describe, it, expect } from 'vitest';
import type { GraphQLError } from 'graphql';

import { validar } from '../../src/graphql/validar';
import { esquemaProducto } from '../../src/graphql/validaciones/catalogo';
import { esquemaCambiarContrasena } from '../../src/graphql/validaciones/admin';

/**
 * F2 · Panel: validación del producto y de la contraseña nueva con Zod.
 * Spec: openspec/changes/f2-panel (CA-4, CA-5, CA-6 y CA-12).
 *
 * El tipo llega con el valor interno (espresso, filtrado, pasteleria): el
 * enum de GraphQL ya lo tradujo antes de llegar al resolver.
 */

function errorDe(fn: () => unknown): GraphQLError {
  try {
    fn();
  } catch (error) {
    return error as GraphQLError;
  }
  throw new Error('Se esperaba un error y no se lanzó ninguno');
}

const FILTRADO = {
  tipo: 'filtrado',
  nombre: 'Filtrado Doble Colombia',
  origen: 'Colombia',
  tamanio: 'Doble',
  gramosCafe: 30,
  precioBase: 3200,
  precioPorGramo: 180,
};

const MUFFIN = { tipo: 'pasteleria', nombre: 'Muffin de vainilla', precioBase: 2500 };

describe('F2 · Panel: validación del producto', () => {
  it('CA-4: un café sin origen o sin gramos se rechaza', () => {
    for (const incompleto of [
      { ...FILTRADO, origen: null },
      { ...FILTRADO, gramosCafe: undefined },
    ]) {
      const error = errorDe(() => validar(esquemaProducto, incompleto));

      expect(error.extensions.code).toBe('BAD_USER_INPUT');
      expect(error.message).toBe('Un café necesita origen, tamaño y gramos.');
    }
  });

  it('CA-4: un café completo pasa y se traduce a las columnas de la base', () => {
    expect(validar(esquemaProducto, FILTRADO)).toEqual({
      tipo: 'filtrado',
      nombre: 'Filtrado Doble Colombia',
      variedad: 'Colombia',
      tamano: 'Doble',
      gramos: 30,
      precio_base: 3200,
      precio_por_gramo: 180,
      descripcion: '',
    });
  });

  it('CA-5: la pastelería con origen se rechaza', () => {
    const error = errorDe(() => validar(esquemaProducto, { ...MUFFIN, origen: 'Colombia' }));

    expect(error.extensions.code).toBe('BAD_USER_INPUT');
    expect(error.message).toBe('La pastelería no lleva origen, tamaño ni gramos.');
  });

  it('CA-6: un precio negativo se rechaza', () => {
    for (const negativo of [
      { ...MUFFIN, precioBase: -1 },
      { ...FILTRADO, precioPorGramo: -1 },
    ]) {
      const error = errorDe(() => validar(esquemaProducto, negativo));

      expect(error.extensions.code).toBe('BAD_USER_INPUT');
      expect(error.message).toBe('Los precios no pueden ser negativos.');
    }
  });
});

describe('F2 · Panel: validación de la contraseña nueva', () => {
  it('CA-12: una contraseña de 11 caracteres se rechaza y una de 12 pasa', () => {
    const error = errorDe(() => validar(esquemaCambiarContrasena, { nueva: 'Corta#2026x' }));

    expect(error.extensions.code).toBe('BAD_USER_INPUT');
    expect(error.message).toBe('La contraseña debe tener entre 12 y 128 caracteres.');
    expect(validar(esquemaCambiarContrasena, { nueva: 'Larga#2026xy' })).toEqual({ nueva: 'Larga#2026xy' });
  });
});
