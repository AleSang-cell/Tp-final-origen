## Why

La funcionalidad 2 de la consigna pide el catálogo en GraphQL: `productos(filtro)` por tipo, origen, texto y precio máximo, y `producto(id)`. Es lo primero que necesita Naza para migrar el menú del sitio. El TP4 ya corrigió la inyección SQL de estos filtros (falla 2); la versión GraphQL tiene que conservar esa corrección.

## What Changes

- Se implementan `Query.productos(filtro, limite)` y `Query.producto(id)` en `src/graphql/resolvers/producto.resolvers.ts`, y los campos del tipo `Producto` (`tamanio`, `gramosCafe`, `variedad`). El precio es la funcionalidad 3 (`f2-precio`).
- La entrada se valida con Zod en `src/graphql/validaciones/catalogo.ts` y `validar()`: origen contra una lista blanca, largo del texto, precio máximo no negativo y `limite` entre 1 y 50 (parte de la falla 28).
- Se **extiende** `src/services/catalogo.service.ts`: `FiltrosCatalogo` suma `precioMax` y `limite` opcionales y se agrega `obtenerActivo(id)`. Las firmas que usa REST no cambian.
- `src/graphql/schema.graphql` no cambia.

## Capabilities

### New Capabilities

- `catalogo`: consulta del catálogo por GraphQL. La spec `f2-precio` y la spec `f2-panel` agregan requisitos a la misma capacidad.

### Modified Capabilities

Ninguna.

## Impact

- **Responsable**: Gian (Fase 2). Revisa Alejo.
- **Desbloquea**: el menú y los filtros del sitio (Naza, Fase 4).
- **Comportamiento del TP4 que se conserva**: consultas parametrizadas (falla 2), solo productos activos en el menú, el mismo orden del menú (tipo, origen, id) y mensajes de error fijos, sin eco de la entrada (fallas 5 a 7).
- **Archivos nuevos**: `src/graphql/validaciones/catalogo.ts`, `tests/unit/catalogo-zod.test.ts`, `tests/resolvers/productos.test.ts`, `tests/seguridad/tp4-catalogo.test.ts`.
- **Archivos modificados** (todos de Gian): `src/graphql/resolvers/producto.resolvers.ts`, `src/services/catalogo.service.ts`.
