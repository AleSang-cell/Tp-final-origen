# Proposal

## Why

El sitio, el panel y la cola de la barra necesitan una forma común de llamar a GraphQL. Un cliente compartido permite conservar la sesión del TP4 y distinguir un rechazo de la operación de un fallo de conexión o de HTTP.

## What Changes

- Definir `consultar(operacion, variables)` en `src/public/js/graphql.js` para enviar una operación nombrada y sus variables por `POST /graphql`, con las credenciales del mismo origen.
- Definir cómo devuelve `data` y cómo informa los errores HTTP, GraphQL y de red, incluidos los `errors` que llegan con HTTP 200.
- Especificar los tests unitarios del cliente con Vitest y jsdom. La migración del sitio y del panel, el transporte de imágenes, la cola, los E2E y la medición comparativa se tratan en cambios posteriores.

## Capabilities

### New Capabilities

- `cliente-graphql` — Transporte GraphQL del navegador, conservación de la sesión y tratamiento uniforme de respuestas.

### Modified Capabilities

Ninguna.

## Impact

- Naza se ocupa de `src/public/js/graphql.js` y `tests/unit/front/graphql-cliente.test.ts`. Alejo revisa la spec antes del primer test.
- Se conserva la sesión por cookie del TP4. El cambio usa el endpoint existente y puede verificarse con respuestas simuladas mientras se completan el SDL y los resolvers de dominio.
