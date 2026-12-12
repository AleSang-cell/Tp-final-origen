# Design

## Context

Controlar el rol solo en la query raíz `pedidos` no alcanza: en GraphQL cada campo es una puerta de entrada. `autorizacion.ts` ya ofrece `requiereRol`.

## Goals / Non-Goals

**Goals:** control de rol en el resolver de `Mesa.pedidos`.

**Non-Goals:** profundidad máxima (falla 27, Alejo), que limita el recorrido pero no autoriza.

## Decisions

**Control en el field resolver.** `Mesa.pedidos` llama a `requiereRol(ctx, 'BARISTA', 'MOZO', 'ADMIN')` **antes** de `loaders.pedidosPorMesa.load()`: sin permiso no se consulta la base.

**Forma del error.** `Mesa.pedidos` es no nulo (`[Pedido!]!`), así que el error sube hasta el primer campo nullable: `Pedido.mesa` queda en `null` y el resto del pedido se devuelve, junto con el error. Es el comportamiento estándar de GraphQL; los tests verifican el código y que no salga ningún dato de la lista.

## Risks / Trade-offs

- Un campo sensible nuevo sin control repetiría la falla: cada campo que exponga datos de terceros necesita su control.
- `pedido(id)` sigue permitiendo recorrer ids (se discute en `f1-pedidos-seguir`); esta spec no lo cambia.
- En un proyecto real: autorización declarativa (directiva o capa de permisos) y negar por defecto.
