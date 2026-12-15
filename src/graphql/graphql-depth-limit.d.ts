/**
 * Tipos de graphql-depth-limit 1.1.0, que no trae los suyos (falla 27).
 * Dueño: Alejo (Fase 3). Spec: openspec/changes/f3-falla-27
 *
 * Se declara acá para no sumar @types/graphql-depth-limit a package.json.
 */
declare module 'graphql-depth-limit' {
  import type { ValidationRule } from 'graphql';

  /** Nombre de campo que corta la medición: texto, expresión regular o función. */
  type ReglaIgnorar = string | RegExp | ((nombreDelCampo: string) => boolean);

  interface OpcionesDepthLimit {
    ignore?: ReglaIgnorar | ReglaIgnorar[];
  }

  /**
   * Regla de validación que rechaza las operaciones con algún campo en un
   * nivel mayor que maxDepth. El callback recibe la profundidad de cada
   * operación del documento, por nombre.
   */
  function depthLimit(
    maxDepth: number,
    options?: OpcionesDepthLimit,
    callback?: (profundidades: Record<string, number>) => void
  ): ValidationRule;

  export = depthLimit;
}
