# catalogo Specification

## Purpose

Catálogo de Cafetería Origen por GraphQL: el menú con filtros y límite, un producto por id, el precio calculado por el dominio y el alta, la edición y la baja de productos desde el panel.

## Requirements

### Requirement: Listar el catálogo

El sistema SHALL responder `productos` sin sesión, con los productos activos ordenados por tipo, origen e id. Los filtros MUST combinarse entre sí.

SDL de referencia (ya está en el esquema, no cambia):

```graphql
input FiltroProductos { tipo: TipoProducto origen: String texto: String precioMax: Int }
type Query {
  productos(filtro: FiltroProductos, limite: Int): [Producto!]!
  producto(id: ID!): Producto
}
```

#### Scenario: CA-1 sin filtros devuelve el catálogo activo

- **GIVEN** Dado un cliente sin sesión y la carga inicial
- **WHEN** Cuando ejecuta `productos` sin filtro
- **THEN** Entonces recibe los 20 productos de la carga inicial (18 cafés y 2 de pastelería)

#### Scenario: CA-2 filtro por tipo

- **GIVEN** Dado la carga inicial
- **WHEN** Cuando ejecuta `productos(filtro: {{ tipo: EXPRESO }})`
- **THEN** Entonces recibe 9 productos y todos tienen `tipo` `EXPRESO`

#### Scenario: CA-3 filtro por origen

- **GIVEN** Dado la carga inicial
- **WHEN** Cuando ejecuta `productos(filtro: {{ origen: "Colombia" }})`
- **THEN** Entonces recibe 6 productos y todos tienen `variedad.nombre` `Colombia`

#### Scenario: CA-4 filtro por texto sin distinguir mayúsculas

- **GIVEN** Dado la carga inicial
- **WHEN** Cuando ejecuta `productos(filtro: {{ texto: "muffin" }})`
- **THEN** Entonces recibe solo «Muffin de chocolate»

#### Scenario: CA-5 filtro por precio máximo

- **GIVEN** Dado la carga inicial
- **WHEN** Cuando ejecuta `productos(filtro: {{ precioMax: 5000 }})`
- **THEN** Entonces recibe al menos un producto y todos tienen `precio` menor o igual a 5000

#### Scenario: CA-6 filtros combinados

- **GIVEN** Dado la carga inicial
- **WHEN** Cuando ejecuta `productos(filtro: {{ tipo: FILTRADO, origen: "Etiopía" }})`
- **THEN** Entonces recibe los 3 filtrados de Etiopía

#### Scenario: CA-7 un producto dado de baja no aparece

- **GIVEN** Dado un producto con `activo` en falso
- **WHEN** Cuando se ejecuta `productos` sin filtro
- **THEN** Entonces ese producto no está en la respuesta

### Requirement: Límite de resultados

El sistema MUST aceptar `limite` entre 1 y 50 y usar 50 cuando no se envía. Fuera de ese rango MUST responder `BAD_USER_INPUT` con el mensaje `El límite debe estar entre 1 y 50.` (parte de la falla 28).

#### Scenario: CA-8 limite acota la respuesta

- **GIVEN** Dado la carga inicial
- **WHEN** Cuando ejecuta `productos(limite: 5)`
- **THEN** Entonces recibe exactamente 5 productos, los primeros del orden del menú

#### Scenario: CA-9 limite fuera de rango

- **GIVEN** Dado la carga inicial
- **WHEN** Cuando ejecuta `productos` con `limite` 0 y después con `limite` 51
- **THEN** Entonces las dos operaciones reciben `BAD_USER_INPUT` con el mensaje `El límite debe estar entre 1 y 50.`

### Requirement: Validación de los filtros

El sistema MUST rechazar con `BAD_USER_INPUT` un filtro inválido, con un mensaje fijo en castellano que no incluya el valor enviado.

#### Scenario: CA-10 origen fuera de la lista blanca

- **GIVEN** Dado un cliente sin sesión
- **WHEN** Cuando ejecuta `productos(filtro: {{ origen: "Marte" }})`
- **THEN** Entonces recibe `BAD_USER_INPUT` con el mensaje `El origen debe ser Brasil, Colombia o Etiopía.`

#### Scenario: CA-11 texto demasiado largo

- **GIVEN** Dado un cliente sin sesión
- **WHEN** Cuando ejecuta `productos` con un `texto` de 61 caracteres
- **THEN** Entonces recibe `BAD_USER_INPUT` con el mensaje `La búsqueda puede tener hasta 60 caracteres.`

#### Scenario: CA-12 precio máximo negativo

- **GIVEN** Dado un cliente sin sesión
- **WHEN** Cuando ejecuta `productos(filtro: {{ precioMax: -1 }})`
- **THEN** Entonces recibe `BAD_USER_INPUT` con el mensaje `El precio máximo no puede ser negativo.`

### Requirement: Un producto por id

El sistema SHALL responder `producto(id)` sin sesión. Un id inexistente o de un producto dado de baja MUST devolver `null` sin errores. Un id que no es un entero positivo MUST responder `BAD_USER_INPUT` con el mensaje `Id de producto inválido.`

#### Scenario: CA-13 producto existente

- **GIVEN** Dado el id de «Espresso Mediano Colombia»
- **WHEN** Cuando se ejecuta `producto(id)`
- **THEN** Entonces recibe ese producto con su `nombre`

#### Scenario: CA-14 producto inexistente

- **GIVEN** Dado un id que no está en la base
- **WHEN** Cuando se ejecuta `producto(id)`
- **THEN** Entonces recibe `producto` en `null` y la respuesta no trae `errors`

#### Scenario: CA-15 producto dado de baja

- **GIVEN** Dado un producto con `activo` en falso
- **WHEN** Cuando se ejecuta `producto(id)` con su id
- **THEN** Entonces recibe `producto` en `null`

#### Scenario: CA-16 id inválido

- **GIVEN** Dado un cliente sin sesión
- **WHEN** Cuando ejecuta `producto(id: "abc")`
- **THEN** Entonces recibe `BAD_USER_INPUT` con el mensaje `Id de producto inválido.`

### Requirement: Campos del producto

El tipo `Producto` SHALL publicar las columnas de la base con los nombres del esquema: `tamanio` sale de `tamano`, `gramosCafe` de `gramos` y `variedad` es un objeto con el nombre del origen y su descripción (`NOTAS_ORIGEN`), o `null` para la pastelería.

#### Scenario: CA-17 campos de un café

- **GIVEN** Dado «Espresso Mediano Colombia»
- **WHEN** Cuando se consultan `tipo`, `tamanio`, `gramosCafe` y `variedad {{ nombre descripcion }}`
- **THEN** Entonces recibe `EXPRESO`, `Mediano`, 27 y la variedad `Colombia` con la descripción de `NOTAS_ORIGEN`

#### Scenario: CA-18 campos de la pastelería

- **GIVEN** Dado «Muffin de chocolate»
- **WHEN** Cuando se consultan `tamanio`, `gramosCafe` y `variedad`
- **THEN** Entonces los tres valen `null`

### Requirement: Seguridad del catálogo

Los filtros MUST llegar a la base como parámetros (falla 2 del TP4). Un intento de inyección SQL MUST NOT ampliar los resultados ni mostrar errores de la base.

#### Scenario: CA-19 inyección por el texto

- **GIVEN** Dado la carga inicial
- **WHEN** Cuando ejecuta `productos` con `texto` igual a `' OR '1'='1`
- **THEN** Entonces recibe una lista vacía y la respuesta no trae `errors`

#### Scenario: CA-20 inyección por el origen

- **GIVEN** Dado un cliente sin sesión
- **WHEN** Cuando ejecuta `productos` con `origen` igual a `Colombia' OR '1'='1`
- **THEN** Entonces recibe `BAD_USER_INPUT` y el mensaje no contiene el valor enviado

### Requirement: Precio calculado por el dominio

`Producto.precio` SHALL valer `calcularPrecio()` de la fila del producto, como entero en pesos. El precio MUST calcularse en cada consulta a partir de las columnas de la base y MUST ser el mismo en `productos` y en `producto(id)`.

#### Scenario: CA-1 precio de un expreso

- **GIVEN** Dado «Espresso Mediano Colombia» (27 g, 180 por gramo, base 2500)
- **WHEN** Cuando se consulta su `precio`
- **THEN** Entonces vale 7360

#### Scenario: CA-2 precio de un filtrado

- **GIVEN** Dado «Filtrado Taza grande Etiopía» (25 g, 240 por gramo, base 3200)
- **WHEN** Cuando se consulta su `precio`
- **THEN** Entonces vale 9200

#### Scenario: CA-3 precio de la pastelería

- **GIVEN** Dado «Muffin de chocolate» y «Porción de torta selva negra»
- **WHEN** Cuando se consulta su `precio`
- **THEN** Entonces valen 2500 y 4200

#### Scenario: CA-4 el precio es el mismo en las dos queries

- **GIVEN** Dado «Espresso Mediano Colombia»
- **WHEN** Cuando se consulta su `precio` con `productos` y con `producto(id)`
- **THEN** Entonces las dos respuestas traen el mismo valor

#### Scenario: CA-5 el precio es un entero aunque la base guarde NUMERIC

- **GIVEN** Dado la base devuelve `precio_base` como texto `"2500.00"`
- **WHEN** Cuando se consulta el `precio` del muffin
- **THEN** Entonces la respuesta trae el número entero 2500

#### Scenario: CA-6 el precio sigue a la base

- **GIVEN** Dado el `precio_base` del muffin cambiado a 3000 en la base
- **WHEN** Cuando se consulta su `precio`
- **THEN** Entonces vale 3000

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
