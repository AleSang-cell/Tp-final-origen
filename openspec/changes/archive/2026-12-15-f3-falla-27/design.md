# Design

## Context

`crearServidorApollo()` no tiene `validationRules`. El esquema permite el ciclo `Pedido.mesa: Mesa` → `Mesa.pedidos: [Pedido!]!`, y la query raíz `pedidos` también devuelve pedidos con su mesa.

Se probó a mano con Apollo 4.13, `src/graphql/schema.graphql` y `depthLimit(6)` de `graphql-depth-limit` 1.1.0:

| Consulta | HTTP | `extensions.code` |
|---|---|---|
| `id` en el nivel 6 (CA-1) | 200 | — |
| `id` en el nivel 6 dentro de un fragmento inline (CA-3) | 200 | — |
| `id` en el nivel 7 (CA-4) | 400 | `GRAPHQL_VALIDATION_FAILED` |
| fragmento con nombre que llega al nivel 7 (CA-2) | 400 | `GRAPHQL_VALIDATION_FAILED` |
| anidación hasta el nivel 50 (CA-5) | 400 | `GRAPHQL_VALIDATION_FAILED` |
| fragmento que se usa a sí mismo (CA-6) | 400 | `GRAPHQL_VALIDATION_FAILED` (dos errores: profundidad y `NoFragmentCycles`) |
| consulta de la barra (CA-8) | 200 | sin error de validación |

El mensaje de la librería es `'Prof' exceeds maximum operation depth of 6`. Ver proposal.md (Why) para la motivación.

## Goals / Non-Goals

**Goals:**

- Un tope de 6 niveles por operación, verificado antes de ejecutar.
- Que no se pueda esquivar con fragmentos ni colgar el servidor con un fragmento cíclico.

**Non-Goals:**

- Quién puede leer `Mesa.pedidos` (falla 30, Kloster).
- El costo de una consulta ancha pero poco profunda, como pedir 50 pedidos con todos sus ítems (falla 28).
- La cantidad de alias (falla 26).
- Limitar la introspección: la librería ignora los campos `__…`, y la introspección se apaga en producción (falla 25).

## Decisions

**`graphql-depth-limit` como regla de validación.** Es lo que sugiere la consigna, ya está instalada desde la pieza 0.A y resuelve los casos difíciles:

- sigue los fragmentos con nombre sin sumar un nivel por ellos (CA-2) y tampoco suma por los inline (CA-3);
- corta la recursión apenas pasa el tope, así un fragmento cíclico termina aunque la regla corra junto con `NoFragmentCycles` (CA-6);
- ignora `__typename` y los demás campos de introspección.

Corre en la validación, así que el rechazo llega antes de ejecutar y no toca la base (CA-4). La librería revisa todas las operaciones del documento, no solo la elegida por `operationName`: es más estricto, y el front manda una operación por documento.

Alternativa descartada: una función propia en un plugin, como en la falla 26. Permitiría usar un código propio, pero reescribiría una librería que ya resuelve fragmentos y ciclos, y que la consigna nombra.

**`GRAPHQL_VALIDATION_FAILED` y el mensaje fijo de `f3-errores`.** Apollo envuelve el error de la regla como error de validación y fija ese código. No se pelea con eso:

- Una operación demasiado honda es un documento que el servidor no acepta, igual que uno con un campo inexistente. El código lo dice.
- `f3-errores` ya reemplaza el mensaje por «La operación no es válida para el esquema.», así que el mensaje en inglés con el nombre de la operación no llega al cliente (CA-7). No hace falta cambiar esa spec.
- A diferencia de la falla 26, no hay un contador de otro integrante que comparta el código, y la consigna reserva `TOO_MANY_REQUESTS` para límites de intentos o de costo.
- El front nunca manda consultas de más de 3 niveles, así que este error solo lo ve quien arma consultas a mano.

**Dónde se mide.** La profundidad de un campo es la cantidad de `{ }` que lo rodean (ver la spec). Con `depthLimit(6)`, el último nivel permitido es el 6. La consulta de la consigna, `pedido { mesa { pedidos { mesa { pedidos … } } } }`, se rechaza a partir de que su campo más hondo llega al nivel 7.

**Código.**

- `seguridad.ts` exporta `LIMITE_PROFUNDIDAD = 6` y `reglaProfundidad = depthLimit(LIMITE_PROFUNDIDAD)`, tipada como `ValidationRule` de graphql-js.
- `crearServidorApollo()` suma `validationRules: [reglaProfundidad]`.
- La librería no trae tipos, y TypeScript estricto rechaza importarla sin declaración. `src/graphql/graphql-depth-limit.d.ts` declara el módulo con la firma `(maxDepth: number, options?: { ignore?: … }, callback?: (profundidades: Record<string, number>) => void) => ValidationRule`. Se descarta sumar `@types/graphql-depth-limit`, porque obliga a tocar `package.json` (archivo congelado) para una sola firma.

**Tests.** `tests/seguridad/falla-27-profundidad.test.ts`:

- CA-4 por HTTP con `agenteGraphQL()`, y con `contadorConsultas` de `db.ts` reiniciado antes de la petición.
- CA-5 y CA-8 con `ejecutar(…, { como: 'barista' })`.
- El resto con `ejecutar()` como anónimo.
- Las consultas que se aceptan (CA-1, CA-3 y CA-8) solo verifican que no haya `GRAPHQL_VALIDATION_FAILED`. Así no dependen de que Kloster haya mergeado sus resolvers, ni de que el anónimo reciba `FORBIDDEN` en `Mesa.pedidos` (falla 30).
- No hay test unitario propio: la medición la hace la librería, y estos escenarios cubren las reglas que importan.

**Validaciones con Zod.** No aplica: no hay argumentos nuevos.

## Risks / Trade-offs

- **[Riesgo] Una pantalla futura necesita más de 6 niveles.** → Hoy la más honda usa 3. Si hiciera falta, se cambia `LIMITE_PROFUNDIDAD` con un cambio de spec.
- **[Trade-off] El cliente no sabe que el rechazo fue por profundidad.** → Recibe el mensaje genérico de validación. Se acepta: solo le pasa a quien arma consultas a mano, y el detalle queda documentado en el README.
- **[Riesgo] 6 niveles, con listas, todavía puede ser mucho trabajo.** → 6 niveles de listas de 50 son muchas filas. Ese tamaño lo acota el costo (falla 28) y el tope de `limite`, no la profundidad.
- **[Dependencia] CA-7 necesita los mensajes fijos de `f3-errores`.** → `f3-errores` es de la tanda A y se implementa antes. Si no, CA-7 queda en rojo hasta que se mergee.
- **[Dependencia] La librería no tiene mantenimiento activo (1.1.0).** → Es un archivo chico, sin dependencias aparte de `arrify`. Si fallara con una versión futura de graphql-js, los escenarios lo detectarían.
