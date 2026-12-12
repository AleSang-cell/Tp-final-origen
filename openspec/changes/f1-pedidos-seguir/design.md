# Design

## Context

`pedidos.service.ts` ya tiene `obtenerConItems(id)` (usada por REST). El esquema declara `pedido(id: ID!): Pedido` como nullable. `resolvers/enums.ts` traduce los estados internos.

## Goals / Non-Goals

**Goals:** `pedido(id)` público, estados con nombres del esquema, `null` si no existe.

**Non-Goals:** `pedidos(estado)` y `cambiarEstadoPedido` (spec `f1-cola-barra`); DataLoaders (spec `f1-sin-n-mas-1`); autorización de `Mesa.pedidos` (spec `f1-falla-30`).

## Decisions

**Id inexistente → `null`.** La consigna dice que `pedido(id)` devuelve `null` o `NOT_FOUND` «según la spec», y la tabla de errores lista `NOT_FOUND` para «el producto o el pedido pedido por id». El esquema declara `pedido` nullable (igual que `producto`, que la consigna fija en `null`), así que esta spec elige `null`: el seguimiento de un id equivocado es un caso normal, no un fallo. `NOT_FOUND` queda para las mutaciones que reciben un id y devuelven un tipo no nulo (`cambiarEstadoPedido`).

**Id con formato inválido.** El resolver acepta el `ID` como texto; si no es un entero positivo, devuelve `null` sin consultar la base. Así no hay `INTERNAL_SERVER_ERROR` por un cast fallido y no se arma SQL con la entrada.

**Resolver delgado.** Valida el formato, llama a `pedidosService.obtenerParaSeguimiento(id)` y no controla rol (es público a propósito: conocer el id alcanza).

**Campos.** `estado` se traduce con `enums.ts`; `total` y `subtotal` salen de los valores guardados (precio del momento), no se recalculan. `items` y `producto` se resuelven con consultas simples; los loaders de `f1-sin-n-mas-1` los reemplazan sin cambiar el contrato.

## Risks / Trade-offs

- **Enumeración de ids:** al ser público, alguien puede recorrer ids y ver estado, ítems y total de pedidos ajenos. El esquema no expone datos personales (no hay `cliente` en `Pedido`), y la consigna lo pide así. Se anota como reflexión en `SEGURIDAD-GRAPHQL.md`; en un proyecto real el id sería un token no adivinable.
- **Cambio de contrato de `Mesa`:** `Pedido.mesa` es público, pero `Mesa.pedidos` no (spec `f1-falla-30`).
