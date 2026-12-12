# Design

## Context

`pedidos.service.ts` tiene `listar(mesa?)` y `cambiarEstado(id, estado)` sin validación de transiciones. `resolvers/enums.ts` traduce los estados y `autorizacion.ts` ofrece `requiereRol`.

## Goals / Non-Goals

**Goals:** cola por estado y mesa con permisos por rol, transiciones en una función pura, límite de 50.

**Non-Goals:** DataLoaders (`f1-sin-n-mas-1`), autorización de `Mesa.pedidos` (`f1-falla-30`), profundidad y costo (Alejo).

## Decisions

**Transiciones como función pura** en `src/services/transiciones.ts`:

```ts
const PERMITIDAS: Record<EstadoPedido, EstadoPedido[]> = {
  PENDIENTE: ['EN_PREPARACION', 'CANCELADO'],
  EN_PREPARACION: ['LISTO'],
  LISTO: ['ENTREGADO'],
  ENTREGADO: [],
  CANCELADO: [],
};
export function transicionValida(desde: EstadoPedido, hacia: EstadoPedido): boolean;
```

Trabaja con los nombres del esquema; la traducción al valor interno se hace en el borde.

**Cambio atómico.** `UPDATE pedidos SET estado = $1 WHERE id = $2 AND estado = $3`, para que dos baristas a la vez no salteen un paso. Si no actualiza ninguna fila, se relee: si no existe, `NOT_FOUND`; si cambió de estado, `BAD_USER_INPUT`.

**Permisos** en el resolver: `requiereRol(ctx, 'BARISTA', 'MOZO', 'ADMIN')` en `pedidos` y `requiereRol(ctx, 'BARISTA', 'ADMIN')` en la mutación.

**Orden** `creado_en ASC, id ASC`, porque es una cola. `listar()` de REST ordena al revés y **no se cambia**.

**Límite** con Zod (`int`, 1 a 50) y 50 por defecto. `mesaId` es el número de mesa, como en `crearPedido`.

## Risks / Trade-offs

- Con límite 50 y sin cursor, solo se ven los 50 más antiguos. Para la barra alcanza, porque filtra por estados abiertos.
- Sin filtro de estado, los pedidos ya entregados ocupan el límite: `barra.html` debe filtrar por estado.
