# rutas-rest Specification

## Purpose

Definir qué queda de la API REST de Cafetería Origen después de migrar a GraphQL, y conservar las reglas del TP4 que solo cubrían sus tests. No cambia el SDL.

## Requirements

### Requirement: Solo quedan tres rutas REST

El servidor MUST exponer bajo `/api` solo `GET /api/salud`, `GET /api/csrf-token` y `POST /api/admin/imagenes`. Cualquier otra ruta o método de `/api` MUST responder HTTP 404 con el JSON `{ "error": "Ruta no encontrada." }`, sin pedir sesión ni token. La excepción son los demás métodos de `/api/admin/imagenes`, donde primero responden los controles de acceso de esa ruta.

#### Scenario: CA-1 · Las rutas viejas no existen, con ningún método

- **WHEN** (Dada la app y un cliente sin sesión ni token, Cuando pide con GET, POST, PUT, PATCH y DELETE las rutas `auth/login`, `auth/logout`, `auth/yo`, `productos`, `productos/1`, `productos/variedades`, `pedidos`, `pedidos/1`, `pedidos/1/estado`, `reportes/facturacion`, `reportes/ventas-por-variedad`, `comentarios`, `comentarios/1`, `admin/usuarios`, `admin/usuarios/1`, `admin/productos`, `admin/cambiar-contrasena`, `admin/probar-conexion`, `admin/subir-archivo` y `_diagnostico` de `/api`)
- **THEN** (Entonces todas las respuestas son HTTP 404 con `{ "error": "Ruta no encontrada." }`)

#### Scenario: CA-2 · El cuerpo no se procesa en una ruta que no existe

- **WHEN** (Dada la app, Cuando un cliente envía `POST /api/pedidos` con `Content-Type: application/json` y el cuerpo ilegible `{"a":`)
- **THEN** (Entonces recibe HTTP 404 con `{ "error": "Ruta no encontrada." }`, no 400)

#### Scenario: CA-3 · Salud y token CSRF responden solo a GET

- **WHEN** (Dada la app, Cuando un cliente pide `/api/salud` y `/api/csrf-token` con GET y después con POST, PUT, PATCH y DELETE)
- **THEN** (Entonces con GET recibe HTTP 200, `ok: true` en la primera y un `token` de 64 caracteres hexadecimales en la segunda, y con los demás métodos HTTP 404)

### Requirement: El token anti-CSRF viaja solo en la cabecera

`POST /api/admin/imagenes` MUST aceptar el token anti-CSRF solo en la cabecera `X-CSRF-Token`. Un token en el cuerpo o en la URL MUST NOT servir.

#### Scenario: CA-4 · Un token en el cuerpo o en la URL se rechaza

- **WHEN** (Dada una sesión de admin y su token válido, Cuando sube un PNG válido con el token en el campo `_csrf` del cuerpo, y otra vez con el token en `?_csrf=`, siempre sin la cabecera)
- **THEN** (Entonces recibe HTTP 403 las dos veces y no se guarda ningún archivo)

### Requirement: Las reglas del TP4 se conservan sin REST

Las reglas de negocio y de seguridad que solo cubrían los tests de REST MUST seguir cumpliéndose por GraphQL y por el sitio.

#### Scenario: CA-5 · El menú publica los precios de la consigna

- **WHEN** (Dada la carga inicial, Cuando un cliente sin sesión consulta `productos { nombre precio }`)
- **THEN** (Entonces Espresso Pocillo Brasil vale 5020, Espresso Taza grande Etiopía 11140, Filtrado Pocillo Brasil 4040, Filtrado Taza grande Etiopía 9200, Muffin de chocolate 2500 y Porción de torta selva negra 4200)

#### Scenario: CA-6 · El filtro PASTELERIA devuelve la pastelería

- **WHEN** (Dada la carga inicial, Cuando un cliente consulta `productos(filtro: { tipo: PASTELERIA })`)
- **THEN** (Entonces recibe exactamente el muffin de chocolate y la porción de torta selva negra)

#### Scenario: CA-7 · Un pedido nuevo suma a la facturación

- **WHEN** (Dado el `resumenVentas` de un admin, Cuando un cliente sin sesión crea con `crearPedido` un pedido de 2 Espresso Pocillo Brasil y el admin vuelve a consultar)
- **THEN** (Entonces `facturado` subió 10040 y `pedidos` subió 1, aunque el pedido siga `PENDIENTE`)

#### Scenario: CA-8 · El sitio sirve sus tres páginas

- **WHEN** (Dada la app, Cuando un cliente pide `/`, `/admin.html` y `/barra.html`)
- **THEN** (Entonces recibe HTTP 200 y HTML que contiene «Origen» en las tres)

#### Scenario: CA-9 · El login no acepta inyección SQL

- **WHEN** (Dado un cliente sin sesión, Cuando ejecuta `login` con la contraseña `x` y los usuarios `' OR 1=1 --`, `valentina'--` y `valentina' OR '1'='1`, y después consulta `yo`)
- **THEN** (Entonces los tres intentos reciben `UNAUTHENTICATED` sin cookie `sid`, y `yo` es `null`)

#### Scenario: CA-10 · La carga inicial guarda las contraseñas con bcrypt

- **WHEN** (Dada la carga inicial, Cuando se lee la columna `password` de todos los usuarios)
- **THEN** (Entonces hay al menos 4 usuarios y cada valor es un hash de bcrypt, distinto de la contraseña)
