# Spec Delta

## Purpose

Permitir que cualquier cliente, con o sin sesión, cree un pedido por GraphQL con entrada validada, total calculado por el dominio y estado inicial `PENDIENTE`.

## ADDED Requirements

### SDL

El esquema ya declara estas piezas (pieza 0.B). Esta funcionalidad **no agrega ni cambia SDL**; se transcribe como referencia:

```graphql
input ItemPedidoInput { productoId: ID! cantidad: Int! }
input NuevoPedidoInput { mesaId: Int items: [ItemPedidoInput!]! }

type Mutation {
  crearPedido(input: NuevoPedidoInput!): Pedido!
}
```

### Requirement: Crear un pedido

El sistema MUST aceptar `crearPedido` sin sesión. `mesaId` es opcional: si falta o es `null`, el pedido es para retirar en la barra y `Pedido.mesa` vale `null`. El total MUST calcularse en el servidor con `calcularPrecio()` por la cantidad de cada ítem, y el estado inicial MUST ser `PENDIENTE`.

#### Scenario: CA-1 · Un cliente sin sesión crea el pedido de ejemplo de la consigna

- **WHEN** (Dado un cliente sin sesión, la mesa 4 y los productos «Espresso Mediano Colombia» y «Muffin de chocolate», Cuando ejecuta `crearPedido` con `mesaId: 4` y dos expresos medianos de Colombia más un muffin)
- **THEN** (Entonces recibe `estado` igual a `PENDIENTE`, `total` igual a 17220 y `mesa.numero` igual a 4)

#### Scenario: CA-2 · El total sale del dominio y no de la entrada

- **WHEN** (Dado un producto cuyo `calcularPrecio()` vale 7360, Cuando se crea un pedido con 3 unidades)
- **THEN** (Entonces `total` vale 22080 y cada `items[].subtotal` vale `calcularPrecio()` por la cantidad)

#### Scenario: CA-3 · Un pedido sin mesa es para retirar en la barra

- **WHEN** (Dado un cliente sin sesión, Cuando ejecuta `crearPedido` sin `mesaId`)
- **THEN** (Entonces el pedido se crea con `estado` `PENDIENTE` y `mesa` vale `null`)

#### Scenario: CA-4 · El pedido queda guardado con sus ítems

- **WHEN** (Dado un `crearPedido` exitoso con dos renglones, Cuando se consulta la base)
- **THEN** (Entonces existe una fila en `pedidos` con el estado interno `abierto` y dos filas en `pedido_items` con el precio unitario del momento)

### Requirement: Validación de la cantidad de ítems

El sistema MUST rechazar con `BAD_USER_INPUT` un pedido con menos de 1 o más de 20 ítems, sin crear ningún pedido.

#### Scenario: CA-5 · Un pedido sin ítems se rechaza

- **WHEN** (Dado un cliente sin sesión, Cuando ejecuta `crearPedido` con `items: []`)
- **THEN** (Entonces recibe un error con `extensions.code` `BAD_USER_INPUT` y no se crea ningún pedido)

#### Scenario: CA-6 · Un pedido con 21 ítems se rechaza y con 20 se acepta

- **WHEN** (Dados dos pedidos, uno con 21 renglones y otro con 20, Cuando se ejecuta `crearPedido` con cada uno)
- **THEN** (Entonces el de 21 recibe `BAD_USER_INPUT` y no se crea, y el de 20 se crea con `estado` `PENDIENTE`)

### Requirement: Validación de la cantidad por ítem

El sistema MUST rechazar con `BAD_USER_INPUT` cualquier cantidad que no sea un entero entre 1 y 20, sin crear ningún pedido (falla 9 del TP4).

#### Scenario: CA-7 · Cantidad cero se rechaza

- **WHEN** (Dado un pedido con un ítem de cantidad 0, Cuando ejecuta `crearPedido`)
- **THEN** (Entonces recibe `BAD_USER_INPUT` con el mensaje «La cantidad debe estar entre 1 y 20» y no se crea ningún pedido)

#### Scenario: CA-8 · Cantidad negativa se rechaza

- **WHEN** (Dado un pedido con un ítem de cantidad -3, Cuando ejecuta `crearPedido`)
- **THEN** (Entonces recibe `BAD_USER_INPUT`, no se crea ningún pedido y la tabla `pedidos` conserva la misma cantidad de filas)

#### Scenario: CA-9 · Cantidad mayor al máximo se rechaza y el máximo se acepta

- **WHEN** (Dados dos pedidos con un ítem de cantidad 21 y otro de cantidad 20, Cuando se ejecuta `crearPedido` con cada uno)
- **THEN** (Entonces el de 21 recibe `BAD_USER_INPUT` y el de 20 se crea)

#### Scenario: CA-10 · Una cantidad no entera o de otro tipo no llega al resolver

- **WHEN** (Dado un pedido con `cantidad: 1.5` o con `cantidad: "2"` en las variables, Cuando se ejecuta `crearPedido`)
- **THEN** (Entonces la respuesta trae un error de GraphQL por tipo inválido, con `extensions.code` `BAD_USER_INPUT`, y no se crea ningún pedido)

### Requirement: Mesa y producto deben existir

El sistema MUST rechazar con `BAD_USER_INPUT` una mesa o un producto inexistente. Ningún error esperado puede terminar como `INTERNAL_SERVER_ERROR`.

#### Scenario: CA-11 · Mesa inexistente

- **WHEN** (Dado un pedido con `mesaId: 99`, Cuando ejecuta `crearPedido`)
- **THEN** (Entonces recibe `BAD_USER_INPUT` con el mensaje «La mesa indicada no existe» y no se crea ningún pedido)

#### Scenario: CA-12 · Producto inexistente

- **WHEN** (Dado un pedido con un `productoId` que no existe, Cuando ejecuta `crearPedido`)
- **THEN** (Entonces recibe `BAD_USER_INPUT` con el mensaje «Uno de los productos del pedido no existe» y no se crea ningún pedido)

#### Scenario: CA-13 · Un id de producto que no es un número se rechaza sin error interno

- **WHEN** (Dado un pedido con `productoId: "abc"`, Cuando ejecuta `crearPedido`)
- **THEN** (Entonces recibe `BAD_USER_INPUT` y el código no es `INTERNAL_SERVER_ERROR`)

#### Scenario: CA-14 · Un renglón inválido no deja un pedido a medias

- **WHEN** (Dado un pedido con un primer ítem válido y un segundo ítem con producto inexistente, Cuando ejecuta `crearPedido`)
- **THEN** (Entonces recibe `BAD_USER_INPUT` y no queda ninguna fila nueva en `pedidos` ni en `pedido_items`)

### Requirement: Seguridad de la entrada (fallas 1 a 4 y 5 a 7 del TP4)

Los valores del `input` MUST llegar a SQL solo como parámetros, y los mensajes de error MUST NOT reflejar la entrada del usuario.

#### Scenario: CA-15 · Una cadena maliciosa como id no ejecuta SQL

- **WHEN** (Dado un pedido con `productoId: "1; DROP TABLE pedidos; --"`, Cuando ejecuta `crearPedido`)
- **THEN** (Entonces recibe `BAD_USER_INPUT` y la tabla `pedidos` sigue existiendo)

#### Scenario: CA-16 · El mensaje de error no refleja la entrada

- **WHEN** (Dado un pedido con `productoId: "<script>alert(1)</script>"`, Cuando ejecuta `crearPedido`)
- **THEN** (Entonces el `message` del error no contiene el texto `<script>` ni el valor enviado)

### Requirement: Mesas de la base

El sistema MUST tener las mesas 1 a 12 sembradas, y la columna `pedidos.mesa_id` MUST ser nullable con clave foránea a `mesas`. La columna `pedidos.mesa` (texto) se conserva para REST hasta el cierre.

#### Scenario: CA-17 · Las doce mesas existen y la 4 está entre ellas

- **WHEN** (Dada la base recién creada con el esquema, Cuando se consulta la tabla `mesas`)
- **THEN** (Entonces hay 12 filas con `numero` de 1 a 12)

#### Scenario: CA-18 · REST sigue creando pedidos con la columna vieja

- **WHEN** (Dada la migración aplicada, Cuando se crea un pedido por la función `crear()` que usa REST, con `mesa` como texto)
- **THEN** (Entonces el pedido se crea con `mesa` en texto y `mesa_id` nulo, y los tests legacy siguen en verde)
