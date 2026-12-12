# Uso de IA

Registramos casos reales en los que hubo que revisar o corregir lo que produjo un agente. La consigna pide al menos cinco entradas grupales, de las cuales dos deben tratar fallas 25 a 32. El plan del grupo apunta a dos entradas por integrante.

En cada entrada, anotar qué se le pidió al agente, qué devolvió, qué estaba mal o era inseguro, cómo se detectó y cómo se corrigió. Si corresponde a una falla 25 a 32, indicar su número. Cuando haya evidencia, vincular la sesión, la revisión o el test correspondiente.

## Alejo

| Entrada | Pedido al agente | Qué devolvió | Qué estaba mal o era inseguro | Cómo se detectó | Cómo se corrigió | Falla o evidencia |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Pendiente | Pendiente | Pendiente | Pendiente | Pendiente | Pendiente |
| 2 | Pendiente | Pendiente | Pendiente | Pendiente | Pendiente | Pendiente |

## Gian

| Entrada | Pedido al agente | Qué devolvió | Qué estaba mal o era inseguro | Cómo se detectó | Cómo se corrigió | Falla o evidencia |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Redactar la spec de sesión (`f2-sesion`), con un criterio para el límite de intentos cuando el login llega con alias (falla 26). | Un CA-7 que decía que en una operación con 6 `login` con alias los 5 primeros reciben UNAUTHENTICATED y el sexto TOO_MANY_REQUESTS. | Era imposible: GraphQL ejecuta los campos de una mutación en orden y, como `login` devuelve `Usuario!` (no nulo), corta la operación en el primer error, así que el segundo alias nunca se ejecuta. El test no podía pasar nunca, y la spec ya estaba aprobada (#12). | Al diseñar el test en rojo, antes de escribir código, revisando cómo ejecuta GraphQL una mutación cuando falla un campo no nulo. | Primero se corrigió la spec en un commit propio, como pide AGENTS.md: el CA-7 nuevo prueba que cada `login` ejecutado cuenta y que la mutación se corta en el primer error. Después, test en rojo y código en verde. | Falla 26 (alias). Commit `spec: f2-sesion, corrige CA-7` en `feat/f2-sesion`; test CA-7 de `tests/seguridad/tp4-sesion.test.ts`, en verde. |
| 2 | Implementar el tope de 50 reseñas en `resenas` (pedido de Alejo, falla 28). | La función `listarRecientes()` con la consulta armada como template string, con `LIMIT ${MAX_RESENAS}`. | Aunque el valor era una constante, interpolar en el SQL es el patrón de la inyección SQL (falla 2 del TP4), y el control SQLI-01 de `check:security` lo marca como crítico. Si más adelante alguien reemplazaba la constante por un dato del usuario, quedaba la inyección abierta. | Revisando las reglas de `scripts/check-security.ts` antes de entregar el código: SQLI-01 rechaza cualquier SQL con `${...}` adentro. | Se escribió el 50 directo en la consulta (`LIMIT 50`), sin interpolar nada, con un comentario que explica por qué. `check:security` quedó en 37/37 y el CA-10 verifica el tope. | Falla 28 (tope de resultados). `src/services/comentarios.service.ts`; test CA-10 de `tests/resolvers/resenas.test.ts`, en verde. |

## Kloster

| Entrada | Pedido al agente | Qué devolvió | Qué estaba mal o era inseguro | Cómo se detectó | Cómo se corrigió | Falla o evidencia |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Pendiente | Pendiente | Pendiente | Pendiente | Pendiente | Pendiente |
| 2 | Pendiente | Pendiente | Pendiente | Pendiente | Pendiente | Pendiente |

## Naza

| Entrada | Pedido al agente | Qué devolvió | Qué estaba mal o era inseguro | Cómo se detectó | Cómo se corrigió | Falla o evidencia |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Pendiente | Pendiente | Pendiente | Pendiente | Pendiente | Pendiente |
| 2 | Pendiente | Pendiente | Pendiente | Pendiente | Pendiente | Pendiente |
