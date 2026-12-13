# Operaciones de catálogo, sesión, reseñas, administración y panel

Responsable: Gian (Fase 2). Contrato: [`src/graphql/schema.graphql`](../../src/graphql/schema.graphql).

Todas las operaciones van por `POST /graphql` con un cuerpo JSON `{ "query": "...", "variables": { ... } }`. La sesión viaja en la cookie `sid` que deja `login`: las operaciones marcadas con un rol fallan sin ella. Los usuarios y contraseñas de prueba están en la sección [2. Usuarios de prueba](../../README.md#2-usuarios-de-prueba) del README.

Los errores llegan en `errors[0].extensions.code`:

| Código | Cuándo |
| --- | --- |
| `BAD_USER_INPUT` | La entrada no pasa la validación (Zod). El mensaje dice qué corregir. |
| `UNAUTHENTICATED` | Falta la sesión, o el usuario o la contraseña son incorrectos. |
| `FORBIDDEN` | Hay sesión, pero el rol no alcanza. |
| `NOT_FOUND` | El recurso no existe. |
| `TOO_MANY_REQUESTS` | Demasiados intentos de login fallidos. |

## Catálogo (público)

Menú con filtros. Todos los filtros son opcionales; `limite` vale 50 si no se manda.

```graphql
query Menu($filtro: FiltroProductos, $limite: Int) {
  productos(filtro: $filtro, limite: $limite) {
    id nombre tipo tamanio gramosCafe precio
    variedad { nombre descripcion }
  }
}
```

```json
{ "filtro": { "tipo": "EXPRESO", "origen": "Colombia", "precioMax": 8000 }, "limite": 5 }
```

Devuelve el Espresso Pocillo Colombia (5740) y el Espresso Mediano Colombia (7360). La Taza grande (8980) queda afuera por `precioMax`. El precio siempre sale de `calcularPrecio()`: gramos × precio por gramo + precio base.

Un producto por id. Si no existe o está dado de baja, devuelve `null`.

```graphql
query Producto($id: ID!) {
  producto(id: $id) { id nombre tamanio gramosCafe precio }
}
```

## Sesión

```graphql
mutation Login($usuario: String!, $contrasena: String!) {
  login(usuario: $usuario, contrasena: $contrasena) { id usuario rol }
}
```

```json
{ "usuario": "valentina", "contrasena": "<la de la sección 2 del README>" }
```

Respuesta: `{ "login": { "id": "1", "usuario": "valentina", "rol": "ADMIN" } }` y la cookie `sid` (HttpOnly, SameSite). Con datos incorrectos responde `UNAUTHENTICATED` con el mensaje genérico «Usuario o contraseña incorrectos.», sin decir cuál de los dos falló. Después de 5 fallos seguidos de la misma cuenta, o 30 de la misma IP, responde `TOO_MANY_REQUESTS` durante 15 minutos.

```graphql
query Yo { yo { id usuario rol } }   # null si no hay sesión
mutation Logout { logout }           # true; borra la sesión en el servidor
```

## Reseñas

Listado público, de la más nueva a la más vieja, con un máximo de 50:

```graphql
query Resenas { resenas { id autor texto puntaje creadaEn } }
```

Crear una reseña (con sesión, cualquier rol). El autor sale de la sesión, no de la entrada:

```graphql
mutation Resenar($texto: String!, $puntaje: Int!) {
  crearResena(texto: $texto, puntaje: $puntaje) { id autor puntaje creadaEn }
}
```

```json
{ "texto": "El Filtrado Etiopía, un espectáculo.", "puntaje": 5 }
```

`texto` va de 1 a 500 caracteres y `puntaje` es un entero de 1 a 5; si no, `BAD_USER_INPUT`. El texto se guarda tal cual, como dato: el front lo muestra con `textContent`.

## Administración (rol ADMIN)

```graphql
query Usuarios { usuarios { id usuario rol } }
```

Cambiar el rol de otro usuario. El propio rol no se puede cambiar (`FORBIDDEN`, «No podés cambiar tu propio rol.»), y un id que no existe responde `NOT_FOUND`.

```graphql
mutation CambiarRol($usuarioId: ID!, $rol: Rol!) {
  cambiarRol(usuarioId: $usuarioId, rol: $rol) { id usuario rol }
}
```

```json
{ "usuarioId": "3", "rol": "BARISTA" }
```

Ventas de café por origen. Las fechas son opcionales y van como `AAAA-MM-DD`; `hasta` incluye el día completo. Los pedidos cancelados y la pastelería no cuentan.

```graphql
query Reporte($desde: String, $hasta: String) {
  reportePorOrigen(desde: $desde, hasta: $hasta) { origen unidades facturado }
}
```

```json
{ "desde": "2026-12-01", "hasta": "2026-12-31" }
```

Probar la conexión con un servidor de la lista blanca (`proveedor.origen.com`, `localhost` o `127.0.0.1`). El comando corre sin shell y con argumentos separados; otro host responde `BAD_USER_INPUT` «Servidor no permitido.».

```graphql
mutation Probar { probarConexion(host: "proveedor.origen.com") }
```

## Panel (rol ADMIN)

### Productos

Alta, edición y baja. El precio que devuelven sale de `calcularPrecio()`, igual que en el menú.

```graphql
mutation Crear($input: ProductoInput!) {
  crearProducto(input: $input) { id nombre tipo tamanio gramosCafe precio variedad { nombre } }
}
```

```json
{
  "input": {
    "tipo": "EXPRESO", "nombre": "Espresso Doble Brasil", "origen": "Brasil",
    "tamanio": "Doble", "gramosCafe": 40, "precioBase": 2500, "precioPorGramo": 140
  }
}
```

Devuelve el producto con `precio` 8100 (40 × 140 + 2500). Reglas de `ProductoInput`, todas con `BAD_USER_INPUT`:

| Regla | Mensaje |
| --- | --- |
| `nombre` de 2 a 80 caracteres | El nombre debe tener entre 2 y 80 caracteres. |
| `nombre` que ya existe | Ya existe un producto con ese nombre. |
| `origen` fuera de la lista | El origen debe ser Brasil, Colombia o Etiopía. |
| café (`EXPRESO` o `FILTRADO`) sin `origen`, `tamanio` (1 a 30) o `gramosCafe` (1 a 100) | Un café necesita origen, tamaño y gramos. |
| `PASTELERIA` con `origen`, `tamanio` o `gramosCafe` | La pastelería no lleva origen, tamaño ni gramos. |
| `precioBase` o `precioPorGramo` fuera de 0 a 1.000.000 | Los precios no pueden ser negativos. |
| `descripcion` de más de 300 caracteres | La descripción puede tener hasta 300 caracteres. |

`actualizarProducto` recibe el formulario completo (el mismo `ProductoInput`). Si el producto no existe o está dado de baja responde `NOT_FOUND` «El producto no existe.»: una edición no reactiva un producto dado de baja.

```graphql
mutation Actualizar($id: ID!, $input: ProductoInput!) {
  actualizarProducto(id: $id, input: $input) { id nombre precio }
}
```

`eliminarProducto` es una baja lógica: el producto sale de `productos` y `producto(id)`, pero los pedidos viejos lo conservan. Un id inexistente responde `NOT_FOUND`.

```graphql
mutation Eliminar($id: ID!) { eliminarProducto(id: $id) { id nombre } }
```

### Contraseña

Cambia la contraseña del usuario de la sesión (solo ADMIN, como en el TP4). La nueva va de 12 a 128 caracteres y se guarda con bcrypt. La sesión actual sigue abierta.

```graphql
mutation Cambiar($nueva: String!) { cambiarContrasena(nueva: $nueva) }   # true
```

### Resumen de ventas

```graphql
query Resumen {
  resumenVentas {
    facturado pedidos ticketPromedio
    masVendido { nombre tipo unidades }
    unidadesPorTipo { tipo unidades }
  }
}
```

Con un pedido de 2 Espresso Mediano Colombia y otro de un muffin devuelve `facturado` 17220, `pedidos` 2, `ticketPromedio` 8610, `masVendido` el espresso con 2 unidades y `unidadesPorTipo` `EXPRESO` 2 y `PASTELERIA` 1. Los pedidos cancelados no cuentan. Sin ventas, todo vale 0, `masVendido` es `null` y `unidadesPorTipo` viene vacío.

## Imágenes del panel (REST)

GraphQL no está pensado para enviar archivos, así que la subida sigue en REST:

- `POST /api/admin/imagenes`, con sesión de admin y cabecera `x-csrf-token`.
- Cuerpo JSON `{ "nombre": "foto.png", "contenidoBase64": "..." }`: PNG, JPG, GIF o WEBP de hasta 2 MB.
- Responde `200 { "url": "/uploads/<uuid>.png", "bytes": 12345 }`, o `400` / `413 { "error": "..." }`.
