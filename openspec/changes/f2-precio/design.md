## Context

`src/catalogo.ts` define `calcularPrecio({ gramos, precio_por_gramo, precio_base })`. `catalogo.service.listar()` ya agrega un campo `precio` a cada fila, pero otras filas de productos (por ejemplo, las que traigan los loaders de pedidos de la Fase 1) pueden no tenerlo.

## Goals / Non-Goals

**Goals:** un único lugar donde se calcula el precio que publica la API.

**Non-Goals:** cambiar la regla de precio o la tabla de precios; los subtotales de los pedidos (Kloster).

## Decisions

- `Producto.precio` llama siempre a `calcularPrecio(padre)` y redondea con `Math.round()`. No usa el `precio` que pueda traer la fila, así el valor es igual venga de donde venga el producto (catálogo, loader de pedidos o ABM).
- No hay argumento ni entrada que permita fijar el precio: el esquema no lo ofrece.
- `calcularPrecio()` convierte con `Number()` los `NUMERIC` que `pg` devuelve como texto.

### Tests

| Archivo | Nivel | Criterios |
| --- | --- | --- |
| `tests/unit/precio.test.ts` | unitario, sobre `calcularPrecio()` y el resolver `Producto.precio` con filas armadas en el test | CA-1, CA-2, CA-3, CA-5 y CA-6 |
| `tests/resolvers/productos-precio.test.ts` | resolvers (`ejecutar`) | CA-1, CA-4 y CA-6 |

CA-6 cambia el precio en la base y la restaura al terminar.

El resolver también se prueba de forma unitaria porque `catalogo.service` ya agrega `precio` a cada fila: por `ejecutar` el campo sale bien aunque `Producto.precio` no exista. Solo con una fila sin `precio` (como las de los loaders de pedidos), con `NUMERIC` como texto o con un `precio` viejo, el test muestra que el valor sale de `calcularPrecio()`.

## Risks / Trade-offs

- **Redondeo**: con los precios del catálogo el resultado ya es entero. `Math.round()` solo evita decimales si en el futuro se cargan precios por gramo con centavos.
