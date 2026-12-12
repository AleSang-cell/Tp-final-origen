## Context

El TP4 expone el catálogo en `GET /api/productos` y `GET /api/productos/:id`. `catalogo.service.listar()` ya usa una consulta parametrizada, filtra `activo = true` y calcula el precio de cada fila con `calcularPrecio()`. `obtener(id)` no filtra los productos dados de baja. El menú del sitio necesita los mismos datos por GraphQL.

## Goals / Non-Goals

**Goals:** `productos` y `producto` por GraphQL con validación de entrada, límite máximo y los campos del tipo `Producto`.

**Non-Goals:** el precio (spec `f2-precio`), el ABM de productos (spec `f2-panel`), el menú del sitio (Naza) y `ItemPedido.producto` (Kloster).

## Decisions

### Resolvers

`producto.resolvers.ts` exporta `Query.productos`, `Query.producto` y los campos `Producto.tamanio`, `Producto.gramosCafe` y `Producto.variedad`. Cada resolver valida con `validar()` y llama al service: no tiene SQL.

| Campo | Sale de |
| --- | --- |
| `tipo` | `tipo` (valores internos de enums.ts) |
| `tamanio` | `tamano` |
| `gramosCafe` | `gramos` |
| `variedad` | `variedad ? { nombre: variedad, descripcion: NOTAS_ORIGEN[variedad] } : null` |

Estos field resolvers también sirven para `ItemPedido.producto` de Kloster, porque el padre es la misma fila de `productos`.

### Validación con Zod (`validaciones/catalogo.ts`)

| Entrada | Regla | Mensaje |
| --- | --- | --- |
| `filtro.origen` | `Brasil`, `Colombia` o `Etiopía` | El origen debe ser Brasil, Colombia o Etiopía. |
| `filtro.texto` | se recorta; hasta 60 caracteres; vacío equivale a sin filtro | La búsqueda puede tener hasta 60 caracteres. |
| `filtro.precioMax` | entero mayor o igual a 0 | El precio máximo no puede ser negativo. |
| `limite` | entero de 1 a 50; por defecto 50 | El límite debe estar entre 1 y 50. |
| `id` | texto de dígitos, mayor que 0 | Id de producto inválido. |

`filtro.tipo` ya llega validado por GraphQL (enum) y con el valor interno (`espresso`).

### Service (expandir, no romper)

- `FiltrosCatalogo` suma `precioMax?: number` y `limite?: number`. `listar()` aplica `precioMax` sobre el precio calculado y después `limite`. REST no los envía, así que su comportamiento no cambia.
- Se agrega `obtenerActivo(id)`, igual a `obtener` pero con `activo = true`. `obtener` queda como está porque lo usa REST.
- El resolver traduce `origen` a `variedad` y `texto` a `q`, que son los nombres del service.

### Tests

| Archivo | Nivel | Criterios |
| --- | --- | --- |
| `tests/unit/catalogo-zod.test.ts` | unitario | CA-9 a CA-12 y CA-16 |
| `tests/resolvers/productos.test.ts` | resolvers (`ejecutar`) | CA-1 a CA-8, CA-13 a CA-15, CA-17 y CA-18 |
| `tests/seguridad/tp4-catalogo.test.ts` | seguridad | CA-19 y CA-20 |

Los tests que dan de baja un producto (CA-7 y CA-15) restauran la base al terminar.

## Risks / Trade-offs

- **El precio máximo se filtra en memoria**, después de la consulta, porque el precio no es una columna. El catálogo tiene alrededor de 20 productos, así que no es un problema de rendimiento.
- **`limite` se aplica después de `precioMax`**, para que el límite cuente productos que de verdad se devuelven.
- **Los conteos de CA-1 a CA-6 dependen de la carga inicial** (`src/catalogo.ts`). Si cambia el catálogo, cambian esos números.
