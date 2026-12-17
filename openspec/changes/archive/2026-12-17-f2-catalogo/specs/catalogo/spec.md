# Spec Delta

## Purpose

Catálogo de Cafetería Origen por GraphQL: el menú con filtros y límite, un producto por id, el precio calculado por el dominio y el alta, la edición y la baja de productos desde el panel.

## ADDED Requirements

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

