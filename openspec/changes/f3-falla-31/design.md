# Design

## Context

`crearServidorApollo()` no fija `hideSchemaDetailsFromClientErrors` ni plugins de sugerencias. Se probaron las siete operaciones de la spec contra `src/graphql/schema.graphql` real con Apollo 4.13:

| Vía | Código | Sugerencia actual |
|---|---|---|
| campo (CA-1) | `GRAPHQL_VALIDATION_FAILED` | `Did you mean "cambiarRol"?` |
| argumento (CA-2) | `GRAPHQL_VALIDATION_FAILED` | `Did you mean "estado" or "mesaId"?` |
| enum literal (CA-3) | `GRAPHQL_VALIDATION_FAILED` | `Did you mean the enum value "PENDIENTE"?` |
| input literal (CA-4) | `GRAPHQL_VALIDATION_FAILED` | `Did you mean "mesaId"?` |
| tipo de variable (CA-5) | `GRAPHQL_VALIDATION_FAILED` | `Did you mean "EstadoPedido"?` |
| enum en variables (CA-6) | `BAD_USER_INPUT` | `Did you mean the enum value "PENDIENTE"?` |
| input en variables (CA-7) | `BAD_USER_INPUT` | `Did you mean "mesaId"?` |

- Con `hideSchemaDetailsFromClientErrors: true`, las cinco primeras quedan limpias y **CA-6 y CA-7 siguen con la sugerencia**. El plugin interno de Apollo (`DisableSuggestions`) solo actúa en `validationDidStart`, y los errores de variables nacen después, al ejecutar.
- Un plugin propio en `didEncounterErrors`, con la misma expresión regular, limpió las siete en la prueba.

Ver proposal.md (Why) para la motivación.

## Goals / Non-Goals

**Goals:**

- Una función pura de limpieza, con test unitario.
- Un plugin que la aplica a todos los errores de la operación.
- La opción de Apollo como capa extra.

**Non-Goals:**

- Los mensajes fijos en castellano (`f3-errores`).
- La introspección (falla 25).
- Las sugerencias en errores que no pasan por Apollo (los rechazos de origen y de lotes), que ya tienen mensajes fijos propios.

## Decisions

**Función pura `quitarSugerencias(mensaje)`.** Vive en `seguridad.ts` y devuelve el mensaje sin el sufijo, con `mensaje.replace(/ ?Did you mean .+\?$/, '')`.

- La expresión cubre las formas de graphql-js 16: una sugerencia, varias (`"a", "b", or "c"`) y «the enum value».
- Está anclada al final, así no toca un texto del grupo que, por casualidad, incluya esas palabras en el medio.
- Es la pieza con test unitario (CA-9 a CA-11), que falla hasta que se escribe, sin importar el orden de merge con `f3-errores`.

**Plugin `pluginSinSugerencias`.** Es un `ApolloServerPlugin<Contexto>` con `requestDidStart` → `didEncounterErrors(contexto)`, que reemplaza `error.message` de cada error de `contexto.errors` por `quitarSugerencias(error.message)`.

- `didEncounterErrors` recibe los errores de todas las etapas (parseo, validación, variables y ejecución) antes de `formatError`. Así cubre las siete vías.
- Que `formatError` (`f3-errores`) después reemplace el mensaje no interfiere.

Alternativas descartadas:
- Limpiar dentro de `formatError`. Mezclaría dos fallas en una función, y esta defensa dejaría de existir si `formatError` cambia.
- Usar solo `hideSchemaDetailsFromClientErrors`. Deja pasar CA-6 y CA-7.

**`hideSchemaDetailsFromClientErrors: true`.** Una línea en `crearServidorApollo()`, en todos los entornos. Es redundante con el plugin para las cinco vías de validación, pero es la opción documentada de Apollo para esto, y un lector que la busque la encuentra.

**Todos los entornos.** La consigna exige producción. Aplicarlo siempre evita que el comportamiento dependa del entorno y coincide con la decisión de `f3-errores`. CA-8 lo verifica en desarrollo.

**Tests.**
- `tests/unit/quitar-sugerencias.test.ts` cubre CA-9 a CA-11.
- `tests/seguridad/falla-31-sugerencias.test.ts` cubre CA-1 a CA-8, con `crearServidorApollo('production')` y `crearServidorApollo('development')` más `executeOperation`. Verifica `extensions.code` y que ningún `message` contenga «Did you mean» ni el nombre sugerido, así sirve antes y después de `f3-errores`.

**Validaciones con Zod.** No aplica: no hay argumentos nuevos.

## Risks / Trade-offs

- **[Riesgo] Una versión futura de graphql-js cambia la redacción de las sugerencias (por ejemplo, graphql 17 trae su propia opción).** → CA-1 a CA-7 fallarían y lo detectarían. Además, `f3-errores` reemplaza el mensaje completo.
- **[Riesgo] Mutar `error.message` en un plugin depende de que Apollo use después ese mismo objeto.** → Así lo hace el plugin interno de Apollo, y la prueba a mano lo confirmó en 4.13. El test de integración lo cubre si cambia.
- **[Dependencia] El test usa el parámetro de entorno de `crearServidorApollo()`, que agrega `f3-falla-25`.** → `f3-falla-25` se implementa antes que esta falla. Si no, el test usa el entorno por defecto (`test`) y CA-1 a CA-7 se verifican sin el caso de producción hasta que se mergee.
