import { describe, it, expect } from 'vitest';
import { GraphQLError } from 'graphql';
import { z } from 'zod';

import { validar } from '../../src/graphql/validar';

/**
 * F0.B · Contrato GraphQL: validación de entrada con Zod (CA-20 a CA-23).
 * Spec: openspec/changes/f0b-contrato-graphql
 */

/** Ejecuta fn y devuelve el error que lanza; falla si no lanza nada. */
function errorDe(fn: () => unknown): GraphQLError {
  try {
    fn();
  } catch (error) {
    if (error instanceof GraphQLError) return error;
    throw error;
  }
  throw new Error('Se esperaba un error y no se lanzó ninguno');
}

const esquemaCantidad = z.object({
  cantidad: z
    .number()
    .int('La cantidad debe estar entre 1 y 20')
    .min(1, 'La cantidad debe estar entre 1 y 20')
    .max(20, 'La cantidad debe estar entre 1 y 20'),
});

describe('F0.B · validar', () => {
  it('CA-20: una entrada válida devuelve los datos ya validados', () => {
    expect(validar(esquemaCantidad, { cantidad: 3 })).toEqual({ cantidad: 3 });
  });

  it('CA-21: una entrada inválida lanza BAD_USER_INPUT con el mensaje del esquema', () => {
    const error = errorDe(() => validar(esquemaCantidad, { cantidad: 0 }));

    expect(error.message).toBe('La cantidad debe estar entre 1 y 20');
    expect(error.extensions.code).toBe('BAD_USER_INPUT');
  });

  it('CA-22: el mensaje no refleja el texto que mandó el usuario', () => {
    const esquemaTexto = z.object({
      texto: z.string().max(10, 'El texto puede tener hasta 10 caracteres.'),
    });
    const ataque = '<script>alert(1)</script>';

    const error = errorDe(() => validar(esquemaTexto, { texto: ataque }));

    expect(error.extensions.code).toBe('BAD_USER_INPUT');
    expect(error.message).not.toContain('<script>');
    expect(error.message).not.toContain('alert');
  });

  it('CA-22: tampoco lo refleja una regla sin mensaje propio (mensajes por defecto de Zod)', () => {
    const esquemaNumero = z.object({ precio: z.number() });
    const ataque = '<script>alert(1)</script>';

    const error = errorDe(() => validar(esquemaNumero, { precio: ataque }));

    expect(error.extensions.code).toBe('BAD_USER_INPUT');
    expect(error.message).not.toContain('<script>');
    expect(error.message).not.toContain('alert');
  });

  it('CA-23: con varias reglas inválidas lanza un solo error, el del primer campo', () => {
    const esquemaProducto = z.object({
      nombre: z.string('El nombre es obligatorio.'),
      precio: z.number('El precio es obligatorio.'),
    });

    const error = errorDe(() => validar(esquemaProducto, {}));

    expect(error.message).toBe('El nombre es obligatorio.');
    expect(error.extensions.code).toBe('BAD_USER_INPUT');
  });
});
