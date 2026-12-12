# Spec Delta

## Purpose

El panel del TP4 carga pedidos al recuperar la sesión y permite gestionar el negocio desde distintas pestañas. La migración debe conservar esos flujos y distinguir qué información puede devolver el SDL actual.

### Contrato

Extracto del SDL vigente. La presencia de un campo requiere además un resolver integrado para conectar su pantalla.

```graphql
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

Gian especifica en `f2-imagenes` el par `GET /api/csrf-token` y `POST /api/admin/imagenes` con cookie, cabecera `x-csrf-token` y JSON `{ nombre, contenidoBase64 }`. El éxito es HTTP 200 con `{ url, bytes }` y el fallo lleva `{ error }`.

## ADDED Requirements

### Requirement: Acceso y pedidos

El panel SHALL recuperar la sesión al iniciar, respetar la vista seleccionada y permitir únicamente las acciones del rol.

#### Scenario: CA-1 · Restaura la sesión y la vista de pedidos

- **GIVEN** Dada `/admin.html?vista=pedidos` y una cookie de ADMIN.
- **WHEN** Cuando se recarga la página.
- **THEN** Entonces `yo` recupera `usuario` y `rol`. Se ve Pedidos sin otro login y se carga el listado una vez. Una vista ajena a la lista permitida cae en la vista inicial.

#### Scenario: CA-2 · Inicia y cierra sesión

- **GIVEN** Dado `yo: null` o una sesión vencida.
- **WHEN** Cuando se ingresa con credenciales válidas y luego se cierra sesión.
- **THEN** Entonces el panel solo pide datos protegidos después del ingreso. `logout` retira del DOM los datos privados. `UNAUTHENTICATED` vuelve al ingreso y `TOO_MANY_REQUESTS` informa el error sin reintentar.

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
- **WHEN** Cuando se consulta `reportePorOrigen`.
- **THEN** Entonces se muestran origen, unidades y facturado. El selector de origen filtra las filas recibidas. Un error de fechas no se presenta como ventas nulas.

#### Scenario: CA-8 · Informa conectividad y retira diagnóstico

- **GIVEN** Dado el formulario de conexión.
- **WHEN** Cuando se envía el host como variable.
- **THEN** Entonces se diferencia `true` de `false` y de `BAD_USER_INPUT`. Se muestra texto sin salida de consola. El botón y la petición de diagnóstico desaparecen.

### Requirement: Imágenes

El cliente compartido MUST gestionar la excepción REST con la sesión del mismo origen, token CSRF y el contrato de #12.

#### Scenario: CA-9 · Sube la imagen con el token de la sesión

- **GIVEN** Dada una imagen PNG válida y una sesión ADMIN.
- **WHEN** Cuando se confirma la subida.
- **THEN** Entonces el cliente obtiene `token`, envía el nombre y Base64 sin prefijo de URL de datos, y muestra la URL de la respuesta y el tamaño en bytes. La imagen no se envía a GraphQL.

#### Scenario: CA-10 · Informa fallos de carga sin duplicarla

- **GIVEN** Dado un fallo al pedir el token o una subida con HTTP 400, 401, 403 o 413.
- **WHEN** Cuando se procesa el error.
- **THEN** Entonces sin token se detiene el POST. En los demás casos se muestra `error` como texto, se solicita ingreso si expiró la sesión y no se anuncia éxito ni se repite la subida.

### Requirement: Funciones sujetas a la decisión de f2-panel

Si el grupo ratifica las operaciones de `f2-panel`, el panel SHALL conservar gestión de productos, contraseña e indicadores. La condición se verifica con Gian antes de iniciar este bloque.

#### Scenario: CA-11 · Guarda y da de baja productos

- **GIVEN** Dadas las operaciones de catálogo ratificadas y una sesión ADMIN.
- **WHEN** Cuando se crea, actualiza por ID con el formulario completo o confirma la baja.
- **THEN** Entonces se envía `ProductoInput` en alta y edición, se refresca la tabla tras el éxito y se conserva el formulario ante `BAD_USER_INPUT` o `NOT_FOUND`.

#### Scenario: CA-12 · Cambia la contraseña de la sesión

- **GIVEN** Dada `cambiarContrasena` ratificada.
- **WHEN** Cuando se confirma una contraseña aceptada.
- **THEN** Entonces se limpia el campo solo ante éxito, se conserva la sesión y nunca se registra ni se persiste el secreto.

#### Scenario: CA-13 · Comparte el resumen de ventas

- **GIVEN** Dado `resumenVentas` ratificado.
- **WHEN** Cuando se muestran resumen y reportes.
- **THEN** Entonces ambos usan facturado, pedidos, ticket promedio, unidades por tipo y más vendido de la misma consulta. Un más vendido nulo se representa con un guion.
