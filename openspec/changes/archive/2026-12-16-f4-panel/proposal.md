# Proposal

## Why

El panel del TP4 carga pedidos al recuperar la sesión y permite gestionar el negocio desde distintas pestañas. La migración debe conservar esos flujos y distinguir qué información puede devolver el SDL actual.

## What Changes

- Migrar primero sesión, usuarios, reporte por origen, prueba de conexión e imágenes. Retirar el diagnóstico. Conectar los pedidos cuando Kloster integre #9.
- Concentrar en `graphql.js` la excepción REST de imágenes y su token CSRF.
- Incluir las cinco operaciones confirmadas por Gian en el [PR #26](https://github.com/AleSang-cell/Tp-final-origen/pull/26) para ADMIN. Tras su integración se conectarán `crearProducto`, `actualizarProducto`, `eliminarProducto`, `cambiarContrasena` y `resumenVentas`.

## Capabilities

### New Capabilities

- `panel-administracion` — Gestión del panel y carga de imágenes por personal autorizado.

### Modified Capabilities

Ninguna.

## Impact

Naza modifica `src/public/admin.html`, `src/public/js/admin.js`, `src/public/js/graphql.js` y las pruebas de `tests/unit/front/` tras la aprobación de Alejo y la integración de la spec. El cliente #14, la sesión #17, la administración #20 y la ruta de imágenes #22 ya están en `main`.
