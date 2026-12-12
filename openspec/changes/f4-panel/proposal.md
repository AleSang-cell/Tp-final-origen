# Proposal

## Why

El panel del TP4 carga pedidos al recuperar la sesión y permite gestionar el negocio desde distintas pestañas. La migración debe conservar esos flujos y distinguir qué información puede devolver el SDL actual.

## What Changes

- Migrar por partes la sesión, el listado y los cambios de estado, usuarios, reportes y prueba de conexión. Retirar el diagnóstico.
- Concentrar en `graphql.js` la excepción REST de imágenes y su token CSRF.
- Someter a confirmación de Gian y del grupo las operaciones de `f2-panel` antes de cambiar esos controles.

## Capabilities

### New Capabilities

- `panel-administracion` — Gestión del panel y carga de imágenes por personal autorizado.

### Modified Capabilities

Ninguna.

## Impact

Naza modifica `src/public/admin.html`, `src/public/js/admin.js`, `src/public/js/graphql.js` y pruebas de `tests/unit/front/` tras la aprobación de Alejo. Requiere #14, sesión y administración de Gian (#12) y pedidos de Kloster (#9).
