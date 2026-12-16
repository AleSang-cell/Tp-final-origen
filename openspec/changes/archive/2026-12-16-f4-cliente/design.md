# Design

## Context

En `main` (`97fcf20`), `src/graphql/servidor.ts` ya monta `/graphql` con Apollo sobre Express y `src/graphql/contexto.ts` usa la sesión por cookie del TP4. El SDL ejecutable todavía declara solo `Query.yo` y `Mutation.logout`. El mapa de resolvers de usuario está vacío. El contrato completo y sus cinco códigos de dominio están especificados en `f0b-contrato-graphql`.

## Goals / Non-Goals

**Goals**

- Dar a las pantallas un contrato de transporte común que se pueda verificar con `fetch` simulado antes de integrar cada dominio.

**Non-Goals**

- Los resolvers, servicios, loaders, reglas de Zod y SDL de dominio pertenecen a los cambios de backend. La migración de las pantallas y la subida de imágenes tienen su propio alcance.

## Decisions

### Interfaz del módulo

`src/public/js/graphql.js` exporta `consultar(operacion, variables = {})` como módulo del navegador. `operacion` es una constante con `query` y `operationName`, definidos junto a cada flujo que la use. Los valores, incluidas las credenciales de una futura operación de login, se pasan en `variables`. El ejemplo de sesión de la spec usa el campo vigente `yo` y no agrega SDL. Las etiquetas de script de las pantallas se adaptan en sus cambios de migración.

El `fetch` usa la ruta relativa `/graphql` y `credentials: 'same-origin'` para que el navegador gestione la cookie. Hoy Express aplica el token CSRF del TP4 bajo `/api`. El transporte GraphQL usa POST con `Content-Type: application/json`, como en la spec del endpoint. La política de CSRF de Apollo y cualquier cambio del servidor corresponden a Alejo.

### Resultado para la pantalla

En éxito, la promesa entrega `data`. En un fallo, rechaza con un `Error` que agrega `tipo`, `status` y `errores`. `errores` contiene el mensaje, el código y el path disponibles por cada error GraphQL. El contrato de 0.B define `BAD_USER_INPUT`, `NOT_FOUND`, `UNAUTHENTICATED`, `FORBIDDEN` y `TOO_MANY_REQUESTS`. Apollo ya usa `GRAPHQL_PARSE_FAILED` para documentos inválidos. El cliente conserva los códigos recibidos, incluido `INTERNAL_SERVER_ERROR` cuando esté presente. El saneamiento del mensaje interno es responsabilidad del servidor.

El estado HTTP tiene precedencia si la respuesta está fuera de 2xx, incluso si ese cuerpo trae `errors`. Con 2xx y `errors`, la pantalla recibe un rechazo aunque haya `data` parcial. Así puede conservar el carrito o el formulario y decidir cuándo refrescar. Al migrar cada pantalla, debe mostrar mensajes con `textContent`.

### Verificación aislada

Usar Vitest y jsdom en `tests/unit/front/graphql-cliente.test.ts`, con `fetch` simulado por test y restaurado al terminar. Las respuestas de las pruebas representan los formatos de Apollo y Express. Los escenarios del cliente no requieren resolver `yo`, iniciar sesión en el servidor ni sembrar la base.

## Risks / Trade-offs

- Repetir una mutación tras una falla de red puede duplicar una acción que el servidor ya procesó. El cliente entrega el error y deja el siguiente intento a cargo de quien lo llamó.
- Un proxy o una caída pueden devolver HTML u otro cuerpo ajeno a GraphQL. La pantalla recibe un mensaje genérico en esos casos.

## Open Questions

- Para `f4-panel`, Gian debe confirmar el alcance del ABM, cambio de contraseña y KPIs de `resumenVentas` con el contrato aprobado y la cátedra. Debe confirmar también el contrato de `POST /api/admin/imagenes` en `src/routes/imagenes.routes.ts` y coordinar su montaje en `src/app.ts` con Alejo. El plan ubica el transporte de imágenes en `graphql.js`, pero su método y tratamiento se especificarán con ese contrato.
