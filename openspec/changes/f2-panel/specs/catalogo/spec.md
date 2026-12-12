## ADDED Requirements

### Requirement: Alta, edición y baja de productos

`crearProducto`, `actualizarProducto` y `eliminarProducto` SHALL exigir el rol ADMIN. La baja MUST ser lógica: el producto deja de aparecer en el catálogo, pero los pedidos viejos lo conservan. Un café MUST tener origen, tamaño y gramos; la pastelería MUST NOT tenerlos.

SDL de referencia (ya está en el esquema, no cambia):

```graphql
input ProductoInput {
  tipo: TipoProducto! nombre: String! origen: String tamanio: String gramosCafe: Int
  precioBase: Int! precioPorGramo: Int descripcion: String
}
type Mutation {
  crearProducto(input: ProductoInput!): Producto!
  actualizarProducto(id: ID!, input: ProductoInput!): Producto!
  eliminarProducto(id: ID!): Producto!
}
```

#### Scenario: CA-1 solo admin

- **GIVEN** Dado un cliente sin sesión y una sesión del usuario `cliente`
- **WHEN** Cuando ejecutan cada una de las tres mutaciones
- **THEN** Entonces reciben `UNAUTHENTICATED` y `FORBIDDEN` respectivamente

#### Scenario: CA-2 alta de un café

- **GIVEN** Dado una sesión de admin
- **WHEN** Cuando crea un `EXPRESO` «Espresso Doble Brasil» con tamaño «Doble», 40 gramos, origen Brasil, `precioBase` 2500 y `precioPorGramo` 140
- **THEN** Entonces recibe el producto con `precio` 8100 y aparece en `productos`

#### Scenario: CA-3 nombre repetido

- **GIVEN** Dado una sesión de admin
- **WHEN** Cuando crea un producto llamado «Muffin de chocolate»
- **THEN** Entonces recibe `BAD_USER_INPUT` con el mensaje `Ya existe un producto con ese nombre.`

#### Scenario: CA-4 café incompleto

- **GIVEN** Dado una sesión de admin
- **WHEN** Cuando crea un `FILTRADO` sin origen o sin gramos
- **THEN** Entonces recibe `BAD_USER_INPUT` con el mensaje `Un café necesita origen, tamaño y gramos.`

#### Scenario: CA-5 pastelería con datos de café

- **GIVEN** Dado una sesión de admin
- **WHEN** Cuando crea un producto de `PASTELERIA` con origen Colombia
- **THEN** Entonces recibe `BAD_USER_INPUT` con el mensaje `La pastelería no lleva origen, tamaño ni gramos.`

#### Scenario: CA-6 precio negativo

- **GIVEN** Dado una sesión de admin
- **WHEN** Cuando crea un producto con `precioBase` -1
- **THEN** Entonces recibe `BAD_USER_INPUT` con el mensaje `Los precios no pueden ser negativos.`

#### Scenario: CA-7 edición

- **GIVEN** Dado una sesión de admin y el muffin
- **WHEN** Cuando ejecuta `actualizarProducto` con sus mismos datos y `precioBase` 3000
- **THEN** Entonces recibe el muffin con `precio` 3000

#### Scenario: CA-8 editar un producto inexistente o dado de baja

- **GIVEN** Dado una sesión de admin
- **WHEN** Cuando ejecuta `actualizarProducto` con un id que no existe o de un producto dado de baja
- **THEN** Entonces recibe `NOT_FOUND` con el mensaje `El producto no existe.`

#### Scenario: CA-9 baja lógica

- **GIVEN** Dado una sesión de admin y el muffin
- **WHEN** Cuando ejecuta `eliminarProducto` con su id
- **THEN** Entonces recibe el muffin, deja de aparecer en `productos` y en `producto(id)`, y su fila sigue en la base con `activo` en falso

#### Scenario: CA-10 baja de un producto inexistente

- **GIVEN** Dado una sesión de admin
- **WHEN** Cuando ejecuta `eliminarProducto` con un id que no existe
- **THEN** Entonces recibe `NOT_FOUND` con el mensaje `El producto no existe.`

