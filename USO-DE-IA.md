# Uso de IA

Registramos casos reales en los que hubo que revisar o corregir lo que produjo un agente. La consigna pide al menos cinco entradas grupales, de las cuales dos deben tratar fallas 25 a 32. El plan del grupo apunta a dos entradas por integrante.

En cada entrada, anotar qué se le pidió al agente, qué devolvió, qué estaba mal o era inseguro, cómo se detectó y cómo se corrigió. Si corresponde a una falla 25 a 32, indicar su número. Cuando haya evidencia, vincular la sesión, la revisión o el test correspondiente.

## Alejo

| Entrada | Pedido al agente | Qué devolvió | Qué estaba mal o era inseguro | Cómo se detectó | Cómo se corrigió | Falla o evidencia |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Redactar las tareas de la spec de introspección (`f3-falla-25`), incluida la tarea 3.2: cómo observar la falla a mano antes y después del fix. | Una tarea 3.2 que decía que, antes del fix y con `NODE_ENV=production`, un `curl` con `__schema` devolvía las mutaciones. | Era falso: Apollo ya rechazaba `__schema` en producción por su valor por defecto, como decía el propio design.md. La falla observable era otra: `GET /graphql` con `Accept: text/html` devolvía la landing page. Seguir la tarea al pie de la letra habría llevado a documentar una evidencia que no existía. | Al observar la falla antes de implementar, con la app en Docker con `NODE_ENV=production`: el `curl` con `__schema` devolvió 400 `GRAPHQL_VALIDATION_FAILED`, no las mutaciones. | Se frenó antes de documentar y se corrigió la tarea en un commit `spec:` propio (`09907c8`): la falla en producción es la landing page, `__schema` ya se rechazaba solo por el valor por defecto de Apollo, y el fix lo deja explícito. La sección 25 de SEGURIDAD-GRAPHQL.md registra lo que se observó de verdad. | Falla 25 (introspección). Commit `09907c8`; PR #31; `tests/seguridad/falla-25-introspeccion.test.ts` (CA-5 y CA-6, la landing page). |
| 2 | Escribir el test en rojo del control de `Origin` en `/graphql` (`f3-csrf`), con el CA-6: una petición con `Origin` igual al propio sitio se atiende. | Un CA-6 que armaba el `Origin` con `new URL(peticion.url).host`. Antes de enviar, Supertest todavía no tiene el puerto efímero en esa URL, así que el `Origin` no coincidía con el `Host` real (`127.0.0.1:<puerto>`). | El test pasaba en rojo por la razón equivocada: como todavía no había control de `Origin`, cualquier valor se aceptaba. Un test de regresión que pasa sin verificar nada da una falsa seguridad, justo en un control de seguridad. | En el verde: con el control implementado, el CA-6 falló con 403. El agente frenó, explicó que el test estaba mal y no lo modificó por su cuenta (regla de AGENTS.md). | Se levantó la app con `app.listen(0, '127.0.0.1')`, se tomó el puerto real de `address()` y se armó el `Origin` con ese valor. Fue un commit `test:` propio (`360a07a`), entre el rojo y el verde, sin cambiar la spec. Se verificó contra el código del rojo (solo CA-8 y CA-9 fallan) y del verde (10/10). | CSRF del TP4 en GraphQL (spec `f3-csrf`). Commits `2f0ff94` (rojo), `360a07a` (corrección del test) y `afc5a05` (verde); PR #30; `tests/integracion/csrf.test.ts`. |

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
