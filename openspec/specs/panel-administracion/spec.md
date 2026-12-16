# panel-administracion Specification

## Purpose

El panel del TP4 carga pedidos al recuperar la sesión y permite gestionar el negocio desde distintas pestañas. La migración debe conservar esos flujos y distinguir qué información puede devolver el SDL actual.

### Contrato

Extracto del SDL vigente. La presencia de un campo requiere además un resolver integrado para conectar su pantalla.

```graphql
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
  yo: Usuario
  pedidos(mesaId: Int, estado: EstadoPedido, limite: Int): [Pedido!]!
  usuarios: [Usuario!]!
  reportePorOrigen(desde: String, hasta: String): [ReporteOrigen!]!
  productos(filtro: FiltroProductos, limite: Int): [Producto!]!
  resumenVentas: ResumenVentas!
}
type Mutation {
  login(usuario: String!, contrasena: String!): Usuario!
  logout: Boolean!
  cambiarEstadoPedido(id: ID!, estado: EstadoPedido!): Pedido!
  cambiarRol(usuarioId: ID!, rol: Rol!): Usuario!
  probarConexion(host: String!): Boolean!
  crearProducto(input: ProductoInput!): Producto!
  actualizarProducto(id: ID!, input: ProductoInput!): Producto!
  eliminarProducto(id: ID!): Producto!
  cambiarContrasena(nueva: String!): Boolean!
}
```

El PR #22 integró el par `GET /api/csrf-token` y `POST /api/admin/imagenes` con cookie, cabecera `x-csrf-token` y JSON `{ nombre, contenidoBase64 }`. El éxito es HTTP 200 con `{ url, bytes }` y el fallo lleva `{ error }`.

Gian confirmó el ABM, el cambio de contraseña y el resumen de ventas para ADMIN en #26. En `ProductoInput`, el SDL exige `tipo`, `nombre` y `precioBase`. El validador aplica además las reglas por tipo del producto. El ID de edición viaja en una variable separada.

## Requirements

### Requirement: Acceso y pedidos

El panel SHALL recuperar la sesión al iniciar, respetar la vista seleccionada y permitir únicamente las acciones del rol.

#### Scenario: CA-1 · Restaura la sesión y la vista de pedidos

- **GIVEN** Dada `/admin.html?vista=pedidos` y una cookie de ADMIN.
- **WHEN** Cuando se recarga la página.
- **THEN** Entonces `yo` recupera `id`, `usuario` y `rol` mediante la cookie `sid`. Se ve Pedidos sin otro login y se inicia una sola carga del listado con `PedidosPanel` sin consultar `/api/pedidos`. Una vista ajena a la lista permitida cae en la vista inicial.

#### Scenario: CA-2 · Inicia y cierra sesión

- **GIVEN** Dado `yo: null` o una sesión vencida.
- **WHEN** Cuando se ingresa con credenciales válidas y luego se cierra sesión.
- **THEN** Entonces `login` envía `usuario` y `contrasena` en variables. El panel solo pide datos protegidos tras verificar el rol. Tras el ingreso se verifica el ID de un pedido visible (el SDL no expone el nombre del cliente). `logout` retira del DOM los datos privados. `UNAUTHENTICATED` vuelve al ingreso y `TOO_MANY_REQUESTS` informa el error sin reintentar.

#### Scenario: CA-3 · Muestra la lista sin pedir ítems

- **GIVEN** Dado un listado de hasta 50 pedidos del contrato #9.
- **WHEN** Cuando se carga o se pulsa refrescar.
- **THEN** Entonces se piden `id`, `mesa { numero }`, `estado`, `total` y `creadoEn` sin `items`. Se ve mesa o retiro, fecha local y total. Una lista vacía se distingue del error.

#### Scenario: CA-4 · Cambia solo el pedido elegido

- **GIVEN** Dado un pedido `PENDIENTE` visible para ADMIN.
- **WHEN** Cuando se elige preparar.
- **THEN** Entonces se envía una única `cambiarEstadoPedido` con ID y `EN_PREPARACION` en variables. La tabla y el resumen muestran el estado confirmado. Mientras espera se bloquea otra acción en la fila.

#### Scenario: CA-5 · Evita cambios inválidos y recupera la fila

- **GIVEN** Dado un MOZO o CLIENTE, una transición prohibida o una vista desactualizada.
- **WHEN** Cuando se calculan acciones o llega `BAD_USER_INPUT`, `FORBIDDEN` o `NOT_FOUND`.
- **THEN** Entonces se impiden acciones sin permiso o transición válida. Tras el rechazo se informa como texto y se reconcilia el listado sin repetir la mutación.

### Requirement: Administración

El panel MUST usar operaciones nombradas y variables para usuarios, reportes y conexión. Los controles de administración SHALL estar reservados a ADMIN.

#### Scenario: CA-6 · Administra roles sin cambiar el propio

- **GIVEN** Dado un administrador y otro usuario.
- **WHEN** Cuando se carga `usuarios` y se ejecuta `cambiarRol` con `usuarioId` y `rol`.
- **THEN** Entonces se ven ID, usuario y rol confirmado. El propio rol no es editable. Ante `FORBIDDEN`, `NOT_FOUND` o `BAD_USER_INPUT` se conserva el último rol válido.

#### Scenario: CA-7 · Consulta ventas por origen

- **GIVEN** Dado el reporte sin fechas o con rango válido.
- **WHEN** Cuando se consulta `reportePorOrigen` con fechas opcionales `AAAA-MM-DD`.
- **THEN** Entonces se muestran `origen`, `unidades` y `facturado` de café, sin pastelería ni pedidos cancelados. `hasta` incluye el día completo. El selector de origen filtra las filas recibidas. Ante `BAD_USER_INPUT` se muestra el mensaje en lugar de ventas nulas.

#### Scenario: CA-8 · Informa conectividad y retira diagnóstico

- **GIVEN** Dado el formulario de conexión.
- **WHEN** Cuando se envía por variable un host permitido (`proveedor.origen.com`, `localhost` o `127.0.0.1`) o uno fuera de la lista.
- **THEN** Entonces se diferencia `true` de `false` y de `BAD_USER_INPUT`. Se muestra texto sin salida de consola. El botón y la petición de diagnóstico desaparecen.

### Requirement: Imágenes

El cliente compartido MUST gestionar la excepción REST de #22 con la sesión del mismo origen y un token CSRF de esa sesión.

#### Scenario: CA-9 · Sube la imagen con el token de la sesión

- **GIVEN** Dada una imagen PNG válida y una sesión ADMIN.
- **WHEN** Cuando se confirma la subida.
- **THEN** Entonces `subirImagen` obtiene `token`, manda `x-csrf-token` y el JSON con `nombre` y `contenidoBase64` sin el prefijo de URL de datos. Muestra `url` y `bytes` del HTTP 200. La imagen no se envía a GraphQL.

#### Scenario: CA-10 · Informa fallos de carga sin duplicarla

- **GIVEN** Dado un fallo al pedir el token o una subida con HTTP 400, 401, 403 o 413.
- **WHEN** Cuando se procesa el error.
- **THEN** Entonces sin token se detiene el POST. En los demás casos se muestra `error` como texto, se solicita ingreso si expiró la sesión y no se anuncia éxito ni se repite la subida.

### Requirement: Productos, contraseña y resumen de ventas

El panel SHALL ofrecer a ADMIN las cinco operaciones confirmadas por Gian en #26. Para los demás roles MUST ocultar los controles y omitir las solicitudes administrativas.

#### Scenario: CA-11 · Guarda y da de baja productos

- **GIVEN** Dada una sesión ADMIN y un formulario válido para café o pastelería.
- **WHEN** Cuando se ejecuta `crearProducto(input)`, `actualizarProducto(id, input)` con el formulario completo o `eliminarProducto(id)` tras confirmar la baja.
- **THEN** Entonces el alta y la edición envían `ProductoInput` y muestran el precio devuelto. Se actualiza la lista tras cada éxito y la baja lógica retira el producto. Ante `BAD_USER_INPUT` o `NOT_FOUND` se muestra el mensaje sin perder cambios ni simular un alta.

#### Scenario: CA-12 · Cambia la contraseña de la sesión

- **GIVEN** Dada una sesión ADMIN activa.
- **WHEN** Cuando se envía `cambiarContrasena` con la variable `nueva` de 12 a 128 caracteres, incluidos los espacios.
- **THEN** Entonces solo se limpia el campo si la operación devuelve `true`. La sesión sigue abierta. Se informa `BAD_USER_INPUT` al rechazar la entrada y nunca se registra ni se persiste la contraseña.

#### Scenario: CA-13 · Comparte el resumen de ventas

- **GIVEN** Dado un ADMIN con ventas o sin ellas.
- **WHEN** Cuando se muestran resumen y reportes.
- **THEN** Entonces ambas vistas comparten una consulta `resumenVentas` con `facturado`, `pedidos`, `ticketPromedio`, `masVendido { nombre tipo unidades }` y `unidadesPorTipo { tipo unidades }`. No se cuentan cancelados. Sin ventas se muestran ceros, un guion para `masVendido: null` y ninguna fila por tipo.

#### Scenario: CA-14 · Respeta los campos del formulario según el tipo

- **GIVEN** Dados los mismos controles usados para alta y edición.
- **WHEN** Cuando se elige `EXPRESO`, `FILTRADO` o `PASTELERIA`.
- **THEN** Entonces para café se envían `origen`, `tamanio` y `gramosCafe`. Para pastelería se omiten o van nulos aunque antes se haya elegido café. `precioBase` y, si se informa, `precioPorGramo` son enteros, incluido el cero. Nunca se envían `precio`, `variedad` ni nombres de columnas SQL como parte del input.

#### Scenario: CA-15 · Evita perder valores al editar

- **GIVEN** Dado un producto cuya consulta solo aporta el precio final y la descripción del origen.
- **WHEN** Cuando se abre la edición.
- **THEN** Entonces el formulario exige completar o confirmar expresamente los valores que la API no devuelve antes de guardar. No deduce `precioBase` del precio final ni reemplaza `precioPorGramo` o `descripcion` con valores por defecto silenciosos.
