## Why

La consigna deja una sola ruta REST además de la de salud: la subida de imágenes del panel, `POST /api/admin/imagenes`, porque GraphQL no está pensado para enviar archivos. Hoy la subida está en `POST /api/admin/subir-archivo`, junto con rutas que se van a borrar. Naza necesita el contrato de esta ruta para el transporte de imágenes de `graphql.js`.

## What Changes

- Se agrega `src/routes/imagenes.routes.ts` con la subida del TP4 y todas sus validaciones (extensión, tamaño, tipo real por firma y nombre aleatorio), bajo la ruta `POST /api/admin/imagenes`.
- Se monta en `src/app.ts` con una sola línea, antes del `express.json` global, para que su límite de 3 MB funcione. La ruta vieja queda hasta el cierre.
- Se documenta el contrato de la ruta para el front.

## Capabilities

### New Capabilities

- `imagenes`: subida de imágenes del panel por la única ruta REST.

### Modified Capabilities

Ninguna.

## Impact

- **Responsable**: Gian (Fase 2). Revisa Alejo.
- **Coordinación**: la línea de `src/app.ts` se acuerda con Alejo, que limpia ese archivo en el cierre. El transporte en `graphql.js` es de Naza.
- **Comportamiento del TP4 que se conserva**: rol admin, token CSRF, lista blanca de extensiones sin SVG, máximo de 2 MB, verificación del tipo real por los primeros bytes y nombre generado por el servidor (falla 20).
- **Comportamiento que se corrige**: hoy el `express.json` global de 1 MB corre antes que el límite de 3 MB de la ruta, así que las imágenes de más de unos 750 KB se rechazan con un error genérico. Al montar la ruta antes, se acepta hasta el máximo de 2 MB.
- **Archivos nuevos**: `src/routes/imagenes.routes.ts`, `tests/integracion/imagenes.test.ts`.
- **Archivos modificados**: `src/app.ts` (una línea).
