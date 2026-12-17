# contrato-graphql Specification

## Purpose

Contrato común de la API GraphQL: el esquema SDL único, los valores internos de los enums, los errores con `extensions.code`, el control de sesión y de rol, la validación de entrada con Zod y los tipos generados. Lo usan todos los resolvers.

## Requirements

### Requirement: Esquema SDL único

El proyecto SHALL publicar un único esquema SDL en `src/graphql/schema.graphql`, que es la única fuente de verdad de los tipos. El esquema de producción MUST NOT contener operaciones de prueba ni de diagnóstico. Las listas que pueden crecer MUST aceptar el argumento `limite`.

Fragmento SDL completo:

```graphql
enum TipoProducto { EXPRESO FILTRADO PASTELERIA }
enum EstadoPedido { PENDIENTE EN_PREPARACION LISTO ENTREGADO CANCELADO }
enum Rol { ADMIN BARISTA MOZO CLIENTE }

type Variedad { nombre: String! descripcion: String! }

type Producto {
  id: ID!
  tipo: TipoProducto!
  nombre: String!
  tamanio: String
  gramosCafe: Int
  variedad: Variedad
  precio: Int! # resultado de calcularPrecio(), en pesos
}

type ItemPedido { producto: Producto! cantidad: Int! subtotal: Int! }

type Mesa {
  id: ID!
  numero: Int!
  pedidos(estado: EstadoPedido): [Pedido!]! # BARISTA, MOZO, ADMIN (falla 30)
}

type Pedido {
  id: ID!
  mesa: Mesa # null = para retirar en la barra
  estado: EstadoPedido!
  items: [ItemPedido!]!
  total: Int!
  creadoEn: String! # ISO 8601
}

type Resena { id: ID! autor: String! texto: String! puntaje: Int! creadaEn: String! }
type Usuario { id: ID! usuario: String! rol: Rol! }
type ReporteOrigen { origen: String! unidades: Int! facturado: Int! }

type ProductoVendido { nombre: String! tipo: TipoProducto! unidades: Int! }
type UnidadesPorTipo { tipo: TipoProducto! unidades: Int! }
type ResumenVentas {
  facturado: Int!
  pedidos: Int!
  ticketPromedio: Int!
  masVendido: ProductoVendido
  unidadesPorTipo: [UnidadesPorTipo!]!
}

input FiltroProductos { tipo: TipoProducto origen: String texto: String precioMax: Int }
input ItemPedidoInput { productoId: ID! cantidad: Int! }
input NuevoPedidoInput { mesaId: Int items: [ItemPedidoInput!]! }
input ProductoInput {
  tipo: TipoProducto!
  nombre: String!
  origen: String
  tamanio: String
  gramosCafe: Int
  precioBase: Int!
  precioPorGramo: Int
  descripcion: String
}

type Query {
  productos(filtro: FiltroProductos, limite: Int): [Producto!]!
  producto(id: ID!): Producto
  pedido(id: ID!): Pedido
  pedidos(mesaId: Int, estado: EstadoPedido, limite: Int): [Pedido!]! # BARISTA, MOZO, ADMIN
  resenas: [Resena!]!
  reportePorOrigen(desde: String, hasta: String): [ReporteOrigen!]! # ADMIN
  resumenVentas: ResumenVentas! # ADMIN
  usuarios: [Usuario!]! # ADMIN
  yo: Usuario
}

type Mutation {
  login(usuario: String!, contrasena: String!): Usuario!
  logout: Boolean!
  crearPedido(input: NuevoPedidoInput!): Pedido!
  cambiarEstadoPedido(id: ID!, estado: EstadoPedido!): Pedido! # BARISTA, ADMIN
  crearResena(texto: String!, puntaje: Int!): Resena! # usuario logueado
  cambiarRol(usuarioId: ID!, rol: Rol!): Usuario! # ADMIN
  probarConexion(host: String!): Boolean! # ADMIN
  crearProducto(input: ProductoInput!): Producto! # ADMIN
  actualizarProducto(id: ID!, input: ProductoInput!): Producto! # ADMIN
  eliminarProducto(id: ID!): Producto! # ADMIN
  cambiarContrasena(nueva: String!): Boolean! # ADMIN, como en el TP4
}
```

#### Scenario: CA-1 el esquema es válido

- **GIVEN** Dado el archivo `src/graphql/schema.graphql`
- **WHEN** Cuando se construye con `buildSchema` de graphql 16
- **THEN** Entonces no se produce ningún error

#### Scenario: CA-2 están todas las queries

- **GIVEN** Dado el esquema construido
- **WHEN** Cuando se listan los campos del tipo `Query`
- **THEN** Entonces están `productos`, `producto`, `pedido`, `pedidos`, `resenas`, `reportePorOrigen`, `resumenVentas`, `usuarios` y `yo`

#### Scenario: CA-3 están todas las mutaciones

- **GIVEN** Dado el esquema construido
- **WHEN** Cuando se listan los campos del tipo `Mutation`
- **THEN** Entonces están `login`, `logout`, `crearPedido`, `cambiarEstadoPedido`, `crearResena`, `cambiarRol`, `probarConexion`, `crearProducto`, `actualizarProducto`, `eliminarProducto` y `cambiarContrasena`

#### Scenario: CA-4 no hay operaciones de prueba ni de diagnóstico

- **GIVEN** Dado el esquema de producción
- **WHEN** Cuando se buscan los campos de `Query` y `Mutation`
- **THEN** Entonces no existen `resetear`, `sembrar` ni ningún campo cuyo nombre contenga `diagnostico`

#### Scenario: CA-5 las listas aceptan limite

- **GIVEN** Dado el esquema construido
- **WHEN** Cuando se inspeccionan los argumentos de `Query.productos` y `Query.pedidos`
- **THEN** Entonces los dos tienen un argumento `limite` de tipo `Int`

### Requirement: Valores internos de los enums

Los enums `EstadoPedido`, `Rol` y `TipoProducto` SHALL tener valores internos iguales a los que guarda la base del TP4, para que los resolvers y los services trabajen con los valores de la base y la API publique los nombres del esquema.

La tabla completa de valores está en `design.md`, sección «Enums con valores internos».

#### Scenario: CA-6 un estado de la base sale con el nombre del esquema

- **GIVEN** Dado un resolver de prueba que devuelve el estado `abierto`
- **WHEN** Cuando se consulta ese campo de tipo `EstadoPedido`
- **THEN** Entonces la respuesta trae `PENDIENTE`

#### Scenario: CA-7 un argumento llega al resolver con el valor interno

- **GIVEN** Dado un resolver de prueba que recibe un argumento de tipo `EstadoPedido`
- **WHEN** Cuando se lo llama con `EN_PREPARACION`
- **THEN** Entonces el resolver recibe `preparando`

#### Scenario: CA-8 roles y tipos de producto se traducen

- **GIVEN** Dado resolvers de prueba que devuelven el rol `admin` y el tipo `espresso`
- **WHEN** Cuando se consultan
- **THEN** Entonces la respuesta trae `ADMIN` y `EXPRESO`

#### Scenario: CA-9 el estado cancelado tiene valor interno

- **GIVEN** Dado un resolver de prueba que devuelve `cancelado`
- **WHEN** Cuando se consulta ese campo de tipo `EstadoPedido`
- **THEN** Entonces la respuesta trae `CANCELADO`

### Requirement: Errores con extensions.code

El proyecto SHALL ofrecer un constructor de error por cada código esperado de la consigna. Cada error MUST conservar el mensaje en castellano que recibe y llevar su `extensions.code`. Los constructores de sesión, permisos e intentos MUST usar un mensaje por defecto cuando no reciben uno.

Los constructores son `errorEntrada`, `noEncontrado`, `noAutenticado`, `prohibido` y `demasiadosIntentos`. Sus códigos y mensajes por defecto están en `design.md`, sección «Errores».

#### Scenario: CA-10 error de entrada

- **GIVEN** Dado el mensaje `La cantidad debe estar entre 1 y 20`
- **WHEN** Cuando se construye con `errorEntrada`
- **THEN** Entonces el error tiene ese mensaje y `extensions.code` es `BAD_USER_INPUT`

#### Scenario: CA-11 recurso inexistente

- **GIVEN** Dado el mensaje `El pedido no existe.`
- **WHEN** Cuando se construye con `noEncontrado`
- **THEN** Entonces el error tiene ese mensaje y `extensions.code` es `NOT_FOUND`

#### Scenario: CA-12 falta de sesión con mensaje por defecto

- **GIVEN** Dado que no se pasa mensaje
- **WHEN** Cuando se construye con `noAutenticado`
- **THEN** Entonces el mensaje es `Necesitás iniciar sesión.` y `extensions.code` es `UNAUTHENTICATED`

#### Scenario: CA-13 rol insuficiente con mensaje por defecto

- **GIVEN** Dado que no se pasa mensaje
- **WHEN** Cuando se construye con `prohibido`
- **THEN** Entonces el mensaje es `No tenés permisos para esta operación.` y `extensions.code` es `FORBIDDEN`

#### Scenario: CA-14 demasiados intentos

- **GIVEN** Dado que no se pasa mensaje
- **WHEN** Cuando se construye con `demasiadosIntentos`
- **THEN** Entonces el mensaje es `Demasiados intentos. Probá de nuevo más tarde.` y `extensions.code` es `TOO_MANY_REQUESTS`

### Requirement: Control de sesión y de rol

El proyecto SHALL ofrecer `requiereSesion(ctx)` y `requiereRol(ctx, ...roles)` para que cada resolver controle el acceso. Los dos MUST devolver el usuario de la sesión cuando el acceso está permitido. Sin sesión, MUST lanzar `UNAUTHENTICATED`. Con sesión pero sin un rol permitido, `requiereRol` MUST lanzar `FORBIDDEN`. Los roles se expresan con los valores internos (`admin`, `barista`, `mozo`, `cliente`).

#### Scenario: CA-15 requiereSesion sin usuario

- **GIVEN** Dado un contexto sin usuario
- **WHEN** Cuando se llama a `requiereSesion`
- **THEN** Entonces se lanza un error con `extensions.code` `UNAUTHENTICATED`

#### Scenario: CA-16 requiereSesion con usuario

- **GIVEN** Dado un contexto con el usuario `cliente`
- **WHEN** Cuando se llama a `requiereSesion`
- **THEN** Entonces devuelve ese usuario

#### Scenario: CA-17 requiereRol sin usuario

- **GIVEN** Dado un contexto sin usuario
- **WHEN** Cuando se llama a `requiereRol(ctx, 'admin')`
- **THEN** Entonces se lanza un error con `extensions.code` `UNAUTHENTICATED`

#### Scenario: CA-18 requiereRol con rol insuficiente

- **GIVEN** Dado un contexto con un usuario de rol `cliente`
- **WHEN** Cuando se llama a `requiereRol(ctx, 'admin')`
- **THEN** Entonces se lanza un error con `extensions.code` `FORBIDDEN`

#### Scenario: CA-19 requiereRol con uno de los roles permitidos

- **GIVEN** Dado un contexto con un usuario de rol `barista`
- **WHEN** Cuando se llama a `requiereRol(ctx, 'barista', 'admin')`
- **THEN** Entonces devuelve ese usuario

### Requirement: Validación de entrada con Zod

El proyecto SHALL ofrecer `validar(esquema, entrada)` para los resolvers de mutación. Con una entrada válida MUST devolver los datos ya convertidos y tipados. Con una entrada inválida MUST lanzar un único error `BAD_USER_INPUT` con el mensaje de la primera regla que falla. El mensaje MUST NOT incluir el valor que mandó el usuario.

#### Scenario: CA-20 entrada válida

- **GIVEN** Dado un esquema que pide `cantidad` entera entre 1 y 20
- **WHEN** Cuando se valida `{ cantidad: 3 }`
- **THEN** Entonces devuelve `{ cantidad: 3 }`

#### Scenario: CA-21 entrada inválida con mensaje del esquema

- **GIVEN** Dado un esquema cuya regla dice `La cantidad debe estar entre 1 y 20`
- **WHEN** Cuando se valida `{ cantidad: 0 }`
- **THEN** Entonces se lanza un error con ese mensaje y `extensions.code` `BAD_USER_INPUT`

#### Scenario: CA-22 el mensaje no refleja la entrada

- **GIVEN** Dado un esquema que pide un texto de hasta 10 caracteres
- **WHEN** Cuando se valida el texto `<script>alert(1)</script>`
- **THEN** Entonces el mensaje del error no contiene `<script>` ni ningún fragmento del texto recibido

#### Scenario: CA-23 varias reglas inválidas producen un solo error

- **GIVEN** Dado un esquema con dos campos obligatorios
- **WHEN** Cuando se valida un objeto vacío
- **THEN** Entonces se lanza un único error, con el mensaje del primer campo que falla

### Requirement: Tipos generados desde el esquema

El proyecto SHALL generar los tipos de TypeScript de los resolvers desde el esquema con GraphQL Code Generator (`npm run codegen`). Los tipos de los padres MUST apuntar a las filas de la base mediante mappers. El archivo generado MUST NOT versionarse.

#### Scenario: CA-24 el esquema genera tipos y el proyecto compila

- **GIVEN** Dado el esquema y `codegen.ts`
- **WHEN** Cuando se corren `npm run codegen` y `npm run typecheck`
- **THEN** Entonces se genera `src/graphql/generado.ts`, que git ignora, y el chequeo de tipos termina sin errores
