# Spec Delta

## Purpose

Dar al personal la cola de pedidos y el control de su estado, con transiciones válidas y permisos por rol.

## ADDED Requirements

### SDL

El esquema ya declara estas piezas (pieza 0.B). Esta funcionalidad **no agrega ni cambia SDL**:

```graphql
type Query {
  pedidos(mesaId: Int, estado: EstadoPedido, limite: Int): [Pedido!]! # BARISTA, MOZO, ADMIN
}
type Mutation {
  cambiarEstadoPedido(id: ID!, estado: EstadoPedido!): Pedido! # BARISTA, ADMIN
}
```

### Requirement: Listar la cola de pedidos

El sistema MUST permitir `pedidos` solo a BARISTA, MOZO y ADMIN, filtrando por `estado` y por `mesaId` cuando vienen, ordenados del más antiguo al más nuevo.

#### Scenario: CA-1 · Filtrar por estado

- **WHEN** (Dados un pedido `PENDIENTE` y uno `LISTO`, Cuando un barista ejecuta `pedidos(estado: PENDIENTE)`)
- **THEN** (Entonces recibe solo el pedido `PENDIENTE`)

#### Scenario: CA-2 · Dos estados en una sola operación

- **WHEN** (Dados pedidos `PENDIENTE` y `EN_PREPARACION`, Cuando un barista ejecuta una operación con dos alias de `pedidos`, uno por estado)
- **THEN** (Entonces recibe las dos listas en una sola respuesta, con ítems y mesa de cada pedido)

#### Scenario: CA-3 · Filtrar por mesa

- **WHEN** (Dados pedidos de las mesas 4 y 5, Cuando un mozo ejecuta `pedidos(mesaId: 4)`)
- **THEN** (Entonces recibe solo los de la mesa 4)

#### Scenario: CA-4 · El orden es el de una cola

- **WHEN** (Dados tres pedidos creados en orden, Cuando un barista ejecuta `pedidos`)
- **THEN** (Entonces salen en el orden en que se crearon)

#### Scenario: CA-5 · Sin sesión está prohibido

- **WHEN** (Dado un cliente sin sesión, Cuando ejecuta `pedidos`)
- **THEN** (Entonces recibe `UNAUTHENTICATED` y ningún dato de pedidos)

#### Scenario: CA-6 · Un cliente con sesión no puede

- **WHEN** (Dado un usuario CLIENTE, Cuando ejecuta `pedidos`)
- **THEN** (Entonces recibe `FORBIDDEN` y ningún dato de pedidos)

#### Scenario: CA-7 · Mozo y admin sí pueden

- **WHEN** (Dados un mozo y un admin, Cuando cada uno ejecuta `pedidos`)
- **THEN** (Entonces ambos reciben la lista)

### Requirement: Límite máximo de la lista

El sistema MUST aceptar `limite` entre 1 y 50, con 50 por defecto, y MUST rechazar cualquier otro valor con `BAD_USER_INPUT`.

#### Scenario: CA-8 · Más de 50 se rechaza

- **WHEN** (Dado un barista, Cuando ejecuta `pedidos(limite: 51)`)
- **THEN** (Entonces recibe `BAD_USER_INPUT` con el mensaje «El límite debe estar entre 1 y 50»)

#### Scenario: CA-9 · Menos de 1 se rechaza

- **WHEN** (Dado un barista, Cuando ejecuta `pedidos(limite: 0)`)
- **THEN** (Entonces recibe `BAD_USER_INPUT`)

#### Scenario: CA-10 · El límite recorta la lista

- **WHEN** (Dados cinco pedidos, Cuando un barista ejecuta `pedidos(limite: 2)`)
- **THEN** (Entonces recibe los dos más antiguos)

### Requirement: Transiciones de estado válidas

`cambiarEstadoPedido` MUST permitir solo `PENDIENTE → EN_PREPARACION → LISTO → ENTREGADO`, y `CANCELADO` únicamente desde `PENDIENTE`. Cualquier otra transición MUST rechazarse con `BAD_USER_INPUT` sin modificar el pedido.

#### Scenario: CA-11 · Avanzar paso a paso

- **WHEN** (Dado un pedido `PENDIENTE`, Cuando un barista lo pasa a `EN_PREPARACION`, luego a `LISTO` y luego a `ENTREGADO`)
- **THEN** (Entonces cada respuesta trae el estado nuevo y el pedido queda `ENTREGADO`)

#### Scenario: CA-12 · Cancelar solo desde PENDIENTE

- **WHEN** (Dados un pedido `PENDIENTE` y otro `EN_PREPARACION`, Cuando un barista pasa cada uno a `CANCELADO`)
- **THEN** (Entonces el primero queda `CANCELADO`, y el segundo recibe `BAD_USER_INPUT` y conserva su estado)

#### Scenario: CA-13 · Saltar un paso se rechaza

- **WHEN** (Dado un pedido `PENDIENTE`, Cuando un barista lo pasa a `LISTO`)
- **THEN** (Entonces recibe `BAD_USER_INPUT` y el pedido sigue `PENDIENTE`)

#### Scenario: CA-14 · Retroceder o repetir se rechaza

- **WHEN** (Dado un pedido `LISTO`, Cuando un barista lo pasa a `PENDIENTE` o a `LISTO`)
- **THEN** (Entonces cada intento recibe `BAD_USER_INPUT` y el pedido sigue `LISTO`)

#### Scenario: CA-15 · Un pedido terminado no se mueve

- **WHEN** (Dados un pedido `ENTREGADO` y otro `CANCELADO`, Cuando un barista intenta cambiar cada uno)
- **THEN** (Entonces ambos reciben `BAD_USER_INPUT` y conservan su estado)

### Requirement: Permisos y errores del cambio de estado

El sistema MUST permitir `cambiarEstadoPedido` solo a BARISTA y ADMIN, y MUST responder `NOT_FOUND` si el pedido no existe.

#### Scenario: CA-16 · Un mozo no puede

- **WHEN** (Dado un usuario MOZO, Cuando ejecuta `cambiarEstadoPedido`)
- **THEN** (Entonces recibe `FORBIDDEN` y el pedido conserva su estado)

#### Scenario: CA-17 · Anónimo y cliente no pueden

- **WHEN** (Dados un anónimo y un cliente, Cuando cada uno ejecuta `cambiarEstadoPedido`)
- **THEN** (Entonces el anónimo recibe `UNAUTHENTICATED` y el cliente `FORBIDDEN`)

#### Scenario: CA-18 · Un admin sí puede

- **WHEN** (Dados un admin y un pedido `PENDIENTE`, Cuando lo pasa a `EN_PREPARACION`)
- **THEN** (Entonces el pedido queda `EN_PREPARACION`)

#### Scenario: CA-19 · Pedido inexistente

- **WHEN** (Dados un barista y un id que no existe, Cuando ejecuta `cambiarEstadoPedido`)
- **THEN** (Entonces recibe `NOT_FOUND` y no `INTERNAL_SERVER_ERROR`)

### Requirement: Seguridad de los filtros (fallas 1 a 4 del TP4)

Los filtros MUST llegar a SQL solo como parámetros.

#### Scenario: CA-20 · El filtro de mesa no permite inyección

- **WHEN** (Dado un barista, Cuando ejecuta `pedidos` con la variable `mesaId` en `"4 OR 1=1"`)
- **THEN** (Entonces recibe un error por tipo inválido y la tabla `pedidos` conserva sus filas)
