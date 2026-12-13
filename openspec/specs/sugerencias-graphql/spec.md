# sugerencias-graphql Specification

## Purpose

Evitar que los mensajes de error de la API GraphQL de Cafetería Origen sugieran nombres del esquema (falla 31), para que un atacante no pueda reconstruir operaciones ocultas probando nombres parecidos. No agrega ni cambia SDL.

## Requirements

### Requirement: Ningún error sugiere nombres del esquema

En todo entorno, y en particular con `NODE_ENV=production`, ningún `message` de `errors[]` MUST contener «Did you mean» ni el nombre que graphql-js habría sugerido. Esto rige tanto para los errores de validación del documento como para los de variables. Cada error MUST conservar su `extensions.code`.

#### Scenario: CA-1 · Un campo mal escrito no sugiere la mutación

- **WHEN** (Dado el servidor creado para `production`, Cuando un cliente sin sesión envía `mutation Rol { cambiarRo(usuarioId: "1", rol: ADMIN) { id } }`)
- **THEN** (Entonces recibe `extensions.code` igual a `GRAPHQL_VALIDATION_FAILED` y ningún `message` contiene «Did you mean» ni `cambiarRol`)

#### Scenario: CA-2 · Un argumento mal escrito no sugiere el correcto

- **WHEN** (Dado el servidor creado para `production`, Cuando un cliente sin sesión envía `query Cola { pedidos(estad: PENDIENTE) { id } }`)
- **THEN** (Entonces recibe `extensions.code` igual a `GRAPHQL_VALIDATION_FAILED` y ningún `message` contiene «Did you mean» ni `"estado"`)

#### Scenario: CA-3 · Un valor de enum literal mal escrito no sugiere el correcto

- **WHEN** (Dado el servidor creado para `production`, Cuando un cliente sin sesión envía `query Cola { pedidos(estado: PENDIENT) { id } }`)
- **THEN** (Entonces recibe `extensions.code` igual a `GRAPHQL_VALIDATION_FAILED` y ningún `message` contiene «Did you mean» ni `PENDIENTE`)

#### Scenario: CA-4 · Un campo de input literal mal escrito no sugiere el correcto

- **WHEN** (Dado el servidor creado para `production`, Cuando un cliente sin sesión envía `mutation Pedir { crearPedido(input: { mesaI: 4, items: [] }) { id } }`)
- **THEN** (Entonces recibe `extensions.code` igual a `GRAPHQL_VALIDATION_FAILED` y ningún `message` contiene «Did you mean» ni `mesaId`)

#### Scenario: CA-5 · Un tipo de variable mal escrito no sugiere el correcto

- **WHEN** (Dado el servidor creado para `production`, Cuando un cliente sin sesión envía `query Cola($e: EstadoPedid) { pedidos(estado: $e) { id } }`)
- **THEN** (Entonces recibe `extensions.code` igual a `GRAPHQL_VALIDATION_FAILED` y ningún `message` contiene «Did you mean» ni `EstadoPedido`)

#### Scenario: CA-6 · Un valor de enum en variables no sugiere el correcto

- **WHEN** (Dado el servidor creado para `production`, Cuando un cliente sin sesión envía `query Cola($e: EstadoPedido) { pedidos(estado: $e) { id } }` con las variables `{ "e": "PENDIENT" }`)
- **THEN** (Entonces recibe `extensions.code` igual a `BAD_USER_INPUT` y ningún `message` contiene «Did you mean» ni `PENDIENTE`)

#### Scenario: CA-7 · Un campo de input en variables no sugiere el correcto

- **WHEN** (Dado el servidor creado para `production`, Cuando un cliente sin sesión envía `mutation Pedir($i: NuevoPedidoInput!) { crearPedido(input: $i) { id } }` con las variables `{ "i": { "mesaI": 4, "items": [] } }`)
- **THEN** (Entonces recibe `extensions.code` igual a `BAD_USER_INPUT` y ningún `message` contiene «Did you mean» ni `mesaId`)

#### Scenario: CA-8 · En desarrollo tampoco hay sugerencias

- **WHEN** (Dado el servidor creado para `development`, Cuando un cliente sin sesión envía la operación del CA-1)
- **THEN** (Entonces recibe `extensions.code` igual a `GRAPHQL_VALIDATION_FAILED` y ningún `message` contiene «Did you mean» ni `cambiarRol`)

### Requirement: La limpieza solo quita la sugerencia

Al limpiar un mensaje de error, el sistema MUST quitar únicamente la frase final «Did you mean …?», con una o varias sugerencias, y MUST dejar intacto el resto del mensaje. Un mensaje sin sugerencia MUST quedar igual.

#### Scenario: CA-9 · Se quita una sugerencia simple

- **WHEN** (Dado el mensaje `Cannot query field "cambiarRo" on type "Mutation". Did you mean "cambiarRol"?`, Cuando se limpia)
- **THEN** (Entonces queda `Cannot query field "cambiarRo" on type "Mutation".`)

#### Scenario: CA-10 · Se quitan varias sugerencias juntas

- **WHEN** (Dado el mensaje `Cannot query field "pedido" on type "Query". Did you mean "pedidos", "producto", or "productos"?`, Cuando se limpia)
- **THEN** (Entonces queda `Cannot query field "pedido" on type "Query".`)

#### Scenario: CA-11 · Un mensaje sin sugerencia queda igual

- **WHEN** (Dado el mensaje «La cantidad debe estar entre 1 y 20», Cuando se limpia)
- **THEN** (Entonces queda exactamente «La cantidad debe estar entre 1 y 20»)
