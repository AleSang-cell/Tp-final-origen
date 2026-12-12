# Proposal

## Why

Falla 28 · Consultas costosas. Una operación de pocos niveles y pocos alias igual puede pedir muchísimas filas: `pedidos { mesa { pedidos { items { producto { nombre } } } } }` cumple con el tope de profundidad (falla 27) y no tiene alias (falla 26), pero recorre 50 pedidos, la mesa de cada uno, hasta 50 pedidos por mesa y hasta 20 ítems por pedido. La consigna pide un límite de costo o de complejidad por operación y paginación con un `limite` máximo.

La paginación ya está repartida: el esquema trae `limite` en `productos` y `pedidos` (pieza 0.B), Gian y Kloster lo validan entre 1 y 50 con 50 por defecto (`f2-catalogo`, `f1-cola-barra`), y `Mesa.pedidos` devuelve como mucho 50 por mesa (`f1-sin-n-mas-1`). Falta el tope de costo, que le toca definir a Alejo (AGENTS.md).

Se midió un prototipo del modelo de costo de abajo con `graphql-query-complexity` 2.0.0 (ya instalada en la pieza 0.A) y el esquema real:

| Operación | Costo |
|---|---|
| seguimiento de un pedido | 126 |
| menú (`productos` con todos sus campos) | 450 |
| panel: usuarios, reporte y reseñas juntos | 700 |
| barra: `pendientes` y `enPreparacion` con ítems y mesa | 8 600 |
| tres `pedidos` completos con alias | 12 900 |
| cuatro `pedidos` completos con alias | 17 200 |
| `pedidos { mesa { pedidos { items { producto { nombre } } } } }` | 152 600 |
| `pedidos { mesa { pedidos { mesa { pedidos { id } } } } }` | 255 100 |

**Responsable:** Alejo (Fase 3). **Revisa:** Naza. **Se coordina con:** Naza, que pidió contrastar el costo de la barra (`f4-barra`).

## What Changes

- Cada operación tiene un **costo** que estima cuántos campos va a resolver el servidor, multiplicando por el tamaño posible de cada lista. Si supera **15 000**, se rechaza antes de ejecutar, con HTTP 400, `extensions.code` igual a `TOO_MANY_REQUESTS` y un mensaje fijo en castellano.
- Las listas cuestan según el `limite` que se pida, así que paginar baja el costo.
- Se agrega en `seguridad.ts` el estimador de costo, una función que calcula el costo de una operación y un plugin de Apollo que aplica el tope.
- La sección 28 de SEGURIDAD-GRAPHQL.md documenta también el `limite` de Gian y Kloster.

**Comportamiento del TP4 que se conserva:** el REST del TP4 devolvía listas completas sin paginar, pero cada ruta tenía una forma fija. Con GraphQL el cliente arma la forma: este tope recupera el control sobre cuánto trabajo puede pedir.

## Capabilities

### New Capabilities

- `costo-graphql`: cómo se calcula el costo de una operación GraphQL, cuál es el máximo y cómo se rechazan las operaciones que lo superan.

### Modified Capabilities

Ninguna.

## Impact

- **Archivos de Alejo:**
  - `src/graphql/seguridad.ts`: `LIMITE_COSTO`, `estimadorCosto`, `calcularCosto` y `pluginLimiteCosto`.
  - `src/graphql/servidor.ts`: el plugin en `crearServidorApollo()`.
- **Tests nuevos:** `tests/unit/costo.test.ts` y `tests/seguridad/falla-28-costo.test.ts`.
- **Sin dependencias nuevas** (`graphql-query-complexity` ya está en `package.json` y trae sus tipos) y sin cambios en el esquema.
- **Otros integrantes:**
  - Naza: la barra cuesta 8 600. Si suma `total` y `subtotal`, cuesta 10 700. Las demás pantallas cuestan menos de 1 000. Ninguna se acerca al tope.
  - Gian y Kloster: ningún cambio. Un `limite` fuera de rango cuenta como 50, así que sigue llegando al resolver y recibe su `BAD_USER_INPUT`.
- **Documentación:** sección 28 de SEGURIDAD-GRAPHQL.md, en el PR del código.
