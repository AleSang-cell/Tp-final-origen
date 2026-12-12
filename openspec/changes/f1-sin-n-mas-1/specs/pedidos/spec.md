# Spec Delta

## Purpose

Resolver las relaciones de los pedidos con una cantidad de consultas SQL que no dependa de cuántos pedidos o ítems haya.

## ADDED Requirements

### SDL

Esta funcionalidad **no agrega ni cambia SDL**. Optimiza estos campos:

```graphql
type Pedido { mesa: Mesa items: [ItemPedido!]! }
type ItemPedido { producto: Producto! }
type Mesa { pedidos(estado: EstadoPedido): [Pedido!]! }
```

No agrega códigos de error: un fallo inesperado de la base sigue siendo `INTERNAL_SERVER_ERROR` con mensaje genérico.

### Requirement: Cantidad fija de consultas

Al listar pedidos con sus ítems, productos y mesas, el sistema MUST ejecutar como máximo 4 consultas SQL, sin importar la cantidad de pedidos.

#### Scenario: CA-1 · Veinte pedidos en a lo sumo 4 consultas

- **WHEN** (Dados 20 pedidos con varios ítems y mesas distintas y el contador en cero, Cuando un barista ejecuta `pedidos { id mesa { numero } items { cantidad producto { nombre } } }`)
- **THEN** (Entonces recibe los 20 pedidos completos y el contador vale 4 o menos)

#### Scenario: CA-2 · La cantidad no crece con los datos

- **WHEN** (Dada la misma consulta con 5 pedidos y con 20, Cuando se cuenta cada una)
- **THEN** (Entonces ambas hacen la misma cantidad de consultas)

#### Scenario: CA-3 · La relación inversa también va por lote

- **WHEN** (Dados pedidos de varias mesas, Cuando un barista ejecuta `pedidos { mesa { pedidos { id } } }`)
- **THEN** (Entonces se agrega una sola consulta para los pedidos de todas las mesas)

### Requirement: Resultados correctos por clave

Cada loader MUST devolver los resultados en el mismo orden que las claves recibidas.

#### Scenario: CA-4 · Cada pedido recibe sus propios ítems y su mesa

- **WHEN** (Dados pedidos con ítems y mesas distintas, Cuando se listan juntos)
- **THEN** (Entonces ningún pedido recibe ítems ni mesa de otro)

#### Scenario: CA-5 · Sin mesa o sin ítems no rompe el lote

- **WHEN** (Dados un pedido sin mesa y otro con mesa en la misma consulta, Cuando se listan)
- **THEN** (Entonces el primero trae `mesa: null` y el segundo su mesa, sin errores)

#### Scenario: CA-6 · El filtro por estado de la mesa se respeta

- **WHEN** (Dada una mesa con un pedido `PENDIENTE` y uno `LISTO`, Cuando un barista pide `mesa { pedidos(estado: LISTO) }`)
- **THEN** (Entonces recibe solo el pedido `LISTO`)

### Requirement: Caché por petición

Los loaders MUST crearse en cada petición y MUST NOT compartir caché entre peticiones ni usuarios.

#### Scenario: CA-7 · Un cambio se ve en la petición siguiente

- **WHEN** (Dado un pedido ya consultado, Cuando cambia su estado y se consulta en una petición nueva)
- **THEN** (Entonces la respuesta trae el estado nuevo)
