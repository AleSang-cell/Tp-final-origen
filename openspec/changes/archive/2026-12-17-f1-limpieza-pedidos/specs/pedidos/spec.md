# Spec Delta

## Purpose

Sacar de `pedidos.service.ts` el código que solo usaba la API REST, ya borrada. No cambia el SDL ni ninguna operación.

## REMOVED Requirements

### Requirement: Mesas de la base

**Reason**: El CA-18 pedía que REST siguiera creando pedidos con la mesa en texto. REST ya no existe, y la frase «se conserva para REST hasta el cierre» quedó vieja.

**Migration**: Las mesas sembradas pasan al requisito «Mesas sembradas», con el CA-17 igual y un CA-18 de GraphQL.

## ADDED Requirements

### Requirement: Mesas sembradas

El sistema MUST tener las mesas 1 a 12 sembradas, y la columna `pedidos.mesa_id` MUST ser nullable con clave foránea a `mesas`. La columna `pedidos.mesa` (texto) se conserva sin uso.

#### Scenario: CA-17 · Las doce mesas existen y la 4 está entre ellas

- **WHEN** (Dada la base recién creada con el esquema, Cuando se consulta la tabla `mesas`)
- **THEN** (Entonces hay 12 filas con `numero` de 1 a 12)

#### Scenario: CA-18 · Un pedido de GraphQL guarda la mesa por id

- **WHEN** (Dada la base con las mesas sembradas, Cuando se ejecuta `crearPedido` con `mesaId: 4`)
- **THEN** (Entonces el pedido queda con `mesa_id` igual al id de la mesa 4 y la columna `mesa` (texto) en nulo)

### Requirement: El servicio de pedidos solo expone GraphQL

`src/services/pedidos.service.ts` MUST exponer únicamente `crearDesdeGraphQL`, `obtenerParaSeguimiento`, `listarCola` y `cambiarEstadoValidando`. No MUST conservar funciones que solo usaba REST.

#### Scenario: CA-19 · Las funciones exportadas son las de GraphQL

- **WHEN** (Dado el módulo `pedidos.service`, Cuando se listan sus funciones exportadas)
- **THEN** (Entonces son exactamente `cambiarEstadoValidando`, `crearDesdeGraphQL`, `listarCola` y `obtenerParaSeguimiento`)

#### Scenario: CA-20 · Las operaciones de GraphQL siguen igual

- **WHEN** (Dadas las operaciones `crearPedido`, `pedido`, `pedidos` y `cambiarEstadoPedido`, Cuando se ejecutan sus tests)
- **THEN** (Entonces todos pasan sin cambios)
