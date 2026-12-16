# sitio-publico Specification

## Purpose

Quien compra en el sitio necesita encontrar productos, enviar el carrito sin perderlo ante un error y volver a consultar el pedido. El TP4 ya conserva el carrito local y permite leer reseñas.

### Contrato

Fragmento del SDL de producción en `c88e038`. Los nombres de operación del navegador son independientes de los nombres de los campos.

```graphql
input FiltroProductos { tipo: TipoProducto origen: String texto: String precioMax: Int }
input ItemPedidoInput { productoId: ID! cantidad: Int! }
input NuevoPedidoInput { mesaId: Int items: [ItemPedidoInput!]! }
type Query {
  productos(filtro: FiltroProductos, limite: Int): [Producto!]!
  pedido(id: ID!): Pedido
  yo: Usuario
  resenas: [Resena!]!
}
type Mutation {
  crearPedido(input: NuevoPedidoInput!): Pedido!
  login(usuario: String!, contrasena: String!): Usuario!
  logout: Boolean!
  crearResena(texto: String!, puntaje: Int!): Resena!
}
```

## Requirements

### Requirement: Menú y filtros

El sitio SHALL conservar las tarjetas, los filtros combinables y el resultado de búsqueda del TP4. Los valores ingresados MUST viajar en variables.

#### Scenario: CA-1 · Filtra el menú sin interpolar valores

- **GIVEN** Dado el filtro espresso, origen Colombia y una búsqueda con comillas.
- **WHEN** Cuando terminan los 250 ms de espera de la búsqueda.
- **THEN** Entonces `Menu` pasa `tipo: EXPRESO`, `origen: "Colombia"` y el `texto` en la variable `filtro`. Pide `id`, `nombre`, `tipo`, `precio`, `tamanio` y `variedad { nombre descripcion }`, omite `gramosCafe` y muestra el precio calculado por el servidor.

#### Scenario: CA-2 · Distingue menú vacío y fallo de carga

- **GIVEN** Dada una respuesta vacía, una tarjeta de pastelería o una respuesta `BAD_USER_INPUT`.
- **WHEN** Cuando se completa la búsqueda.
- **THEN** Entonces un arreglo vacío muestra el aviso de lista vacía, la pastelería con `variedad: null` se muestra sin etiqueta de origen y un error se muestra como texto. Una respuesta anterior no reemplaza el resultado del filtro actual.

### Requirement: Carrito y pedido público

El sitio MUST conservar el carrito entre recargas y vaciarlo solo al confirmar la creación. El total confirmado SHALL provenir del servidor.

#### Scenario: CA-3 · Recupera y edita el carrito

- **GIVEN** Dado un producto agregado dos veces.
- **WHEN** Cuando se recarga, se resta una unidad y se quita la última.
- **THEN** Entonces se recupera una fila con cantidad dos, se actualiza el total estimado en cada paso y `origen.carrito` queda vacío.

#### Scenario: CA-4 · Crea un pedido de mesa o para retirar

- **GIVEN** Dado un carrito válido, con o sin sesión.
- **WHEN** Cuando se confirma una vez para la mesa 4 o para retirar en barra.
- **THEN** Entonces `CrearPedido` envía solo `items` con ID y cantidad y `mesaId` igual a 4 o nulo. Muestra el ID, el total confirmado y mesa o retiro, limpia formulario y carrito local y ofrece seguimiento.

#### Scenario: CA-5 · Conserva el pedido rechazado

- **GIVEN** Dado el carrito y una mesa elegida.
- **WHEN** Cuando llega `BAD_USER_INPUT`, HTTP 200 con errores y datos parciales o un fallo de red.
- **THEN** Entonces el mensaje aparece como texto, se conservan cantidades, mesa y almacenamiento local y no se reenvía la mutación automáticamente.

#### Scenario: CA-6 · Sigue el pedido por su número

- **GIVEN** Dado el ID recibido al comprar o ingresado por el cliente.
- **WHEN** Cuando se consulta o actualiza `Seguimiento` con ese ID.
- **THEN** Entonces se ven estado, productos, cantidades, subtotales y total. Con `pedido: null` se informa que no se encontró y se retira el detalle anterior.

### Requirement: Sesión y reseñas

El sitio SHALL reconocer la cookie de la sesión actual y permitir la lectura pública. Para publicar MUST usar la identidad de la sesión.

#### Scenario: CA-7 · Recupera y cierra la sesión

- **GIVEN** Dada una sesión activa o `yo: null`.
- **WHEN** Cuando se abre el sitio, se inicia sesión si hace falta y se cierra con `logout`.
- **THEN** Entonces `yo` recupera la sesión o habilita el ingreso. `login` recibe `usuario` y `contrasena` por variables. Se muestra `usuario` hasta que `logout` devuelve `true`. El carrito se conserva y la contraseña nunca se guarda.

#### Scenario: CA-8 · Informa un ingreso rechazado

- **GIVEN** Dado un visitante sin sesión.
- **WHEN** Cuando el login devuelve `BAD_USER_INPUT`, `UNAUTHENTICATED` o `TOO_MANY_REQUESTS`.
- **THEN** Entonces se muestra el mensaje sin repetir el intento ni dar acceso a publicar.

#### Scenario: CA-9 · Lee y publica una reseña

- **GIVEN** Dadas reseñas con caracteres de marcado.
- **WHEN** Cuando se leen sin sesión y luego se publica con sesión.
- **THEN** Entonces se muestran hasta 50 reseñas de más nueva a más antigua con `textContent` y estrellas. `CrearResena` envía solo `texto` (1 a 500 caracteres tras recortar) y `puntaje` (entero de 1 a 5). El autor lo determina la sesión. Tras el éxito se limpia el formulario y se actualiza la lista.

#### Scenario: CA-10 · Recupera el borrador tras un rechazo

- **GIVEN** Dado un borrador con texto y puntaje.
- **WHEN** Cuando se recibe `UNAUTHENTICATED` o `BAD_USER_INPUT` al publicar.
- **THEN** Entonces se mantienen los campos y se muestra el mensaje. Solo la sesión vencida vuelve a pedir el ingreso.
