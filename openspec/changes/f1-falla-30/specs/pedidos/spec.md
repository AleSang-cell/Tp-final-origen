# Spec Delta

## Purpose

Impedir que una consulta pública llegue a datos reservados al personal a través de una relación.

## ADDED Requirements

### SDL

Esta funcionalidad **no agrega ni cambia SDL**. Protege este campo:

```graphql
type Mesa {
  pedidos(estado: EstadoPedido): [Pedido!]! # BARISTA, MOZO, ADMIN
}
```

### Requirement: Autorización en el campo `Mesa.pedidos`

El sistema MUST permitir `Mesa.pedidos` solo a BARISTA, MOZO y ADMIN, desde cualquier camino que llegue al campo.

#### Scenario: CA-1 · Un anónimo no llega a los pedidos de la mesa

- **WHEN** (Dados dos pedidos de la mesa 4, Cuando un cliente sin sesión ejecuta `pedido(id) { mesa { pedidos { id } } }` con el id de uno)
- **THEN** (Entonces recibe `UNAUTHENTICATED` y la respuesta no contiene el id del otro pedido)

#### Scenario: CA-2 · Un cliente con sesión tampoco

- **WHEN** (Dado un usuario CLIENTE, Cuando ejecuta la misma consulta)
- **THEN** (Entonces recibe `FORBIDDEN` y ningún dato de la lista)

#### Scenario: CA-3 · El personal sí

- **WHEN** (Dados un mozo, un barista y un admin, Cuando cada uno ejecuta la consulta)
- **THEN** (Entonces reciben los pedidos de la mesa sin errores)

#### Scenario: CA-4 · Un alias no saltea el control

- **WHEN** (Dado un anónimo, Cuando pide `pedidos` con dos alias y estados distintos dentro de `mesa`)
- **THEN** (Entonces recibe `UNAUTHENTICATED` y ninguna lista)

### Requirement: La mesa propia sigue siendo pública

El sistema MUST seguir mostrando `Pedido.mesa { numero }` a cualquiera que consulte el pedido.

#### Scenario: CA-5 · Un anónimo ve su número de mesa

- **WHEN** (Dado un pedido de la mesa 4, Cuando un anónimo ejecuta `pedido(id) { mesa { numero } }`)
- **THEN** (Entonces recibe `numero` 4 sin errores)
