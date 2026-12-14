# Proposal

## Why

El equipo necesita verificar que el pedido enviado desde la página pública llegue a la barra y que el cliente vea el estado confirmado. Las pruebas deben poder repetirse sin alterar datos de desarrollo.

## What Changes

- Preparar reset y siembra exclusivamente para la base en memoria de tests y comprobar su ausencia fuera de ese entorno.
- Definir dos recorridos Playwright independientes con Express, Apollo y cookies reales.
- Incluir las regresiones de seguridad del frontend del TP4 que corresponden a Naza.

## Capabilities

### New Capabilities

- `recorridos-de-pedidos` — Verificación integral de la compra y la preparación con datos aislados.

### Modified Capabilities

Ninguna.

## Impact

Naza tiene a cargo `src/graphql/schema.test.graphql`, `src/graphql/resolvers/test.resolvers.ts`, `playwright.config.ts`, `tests/e2e/`, `tests/unit/front/` y `tests/seguridad/tp4-front.test.ts`. Alejo revisa. Se conservan los archivos congelados de arranque y pruebas.
