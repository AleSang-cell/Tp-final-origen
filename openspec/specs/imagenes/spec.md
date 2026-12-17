# imagenes Specification

## Purpose

Subida de imágenes del panel por la única ruta REST nueva, `POST /api/admin/imagenes`, con sesión de admin, token anti-CSRF y validación del archivo.

## Requirements

### Requirement: Contrato de la subida de imágenes

`POST /api/admin/imagenes` SHALL recibir JSON `{ "nombre": "foto.png", "contenidoBase64": "..." }` con la cabecera `x-csrf-token` (el token de `GET /api/csrf-token`) y la cookie de sesión. Si la imagen es válida MUST guardarla en `uploads` con un nombre aleatorio y responder 200 con `{ "url": "/uploads/<uuid>.<ext>", "bytes": <tamaño> }`. Los errores MUST responder `{ "error": "<mensaje>" }`.

#### Scenario: CA-1 subida correcta

- **GIVEN** Dado una sesión de admin y el token CSRF
- **WHEN** Cuando sube un PNG válido de 1 KB
- **THEN** Entonces recibe 200 con una `url` de la forma `/uploads/<uuid>.png` y `bytes` 1024, y el archivo existe en la carpeta de uploads

#### Scenario: CA-2 imagen de casi 2 MB

- **GIVEN** Dado una sesión de admin y el token CSRF
- **WHEN** Cuando sube un PNG válido de 1,9 MB
- **THEN** Entonces recibe 200: el límite del cuerpo de la ruta (3 MB) alcanza para la imagen en base64

### Requirement: Acceso a la subida

La ruta SHALL exigir sesión, rol admin y token CSRF. Sin sesión MUST responder 401; con otro rol, 403; sin token o con un token incorrecto, 403.

#### Scenario: CA-3 sin sesión

- **GIVEN** Dado un cliente sin sesión con token CSRF
- **WHEN** Cuando sube un PNG válido
- **THEN** Entonces recibe 401

#### Scenario: CA-4 con un rol que no es admin

- **GIVEN** Dado una sesión del usuario `cliente` con token CSRF
- **WHEN** Cuando sube un PNG válido
- **THEN** Entonces recibe 403

#### Scenario: CA-5 sin token CSRF

- **GIVEN** Dado una sesión de admin
- **WHEN** Cuando sube un PNG válido sin la cabecera `x-csrf-token`
- **THEN** Entonces recibe 403 y no se guarda ningún archivo

### Requirement: Validación del archivo

La ruta MUST rechazar un archivo que no sea PNG, JPG, GIF o WEBP por su extensión y por su contenido real, o que supere los 2 MB. El nombre que manda el cliente MUST NOT usarse para guardar el archivo.

#### Scenario: CA-6 extensión no permitida

- **GIVEN** Dado una sesión de admin y el token CSRF
- **WHEN** Cuando sube `dibujo.svg` o `pagina.html`
- **THEN** Entonces recibe 400 con el mensaje `Tipo de archivo no permitido. Solo imágenes PNG, JPG, GIF o WEBP.`

#### Scenario: CA-7 contenido que no es imagen

- **GIVEN** Dado una sesión de admin y el token CSRF
- **WHEN** Cuando sube `foto.png` cuyo contenido es HTML
- **THEN** Entonces recibe 400 con el mensaje `El contenido del archivo no es una imagen válida.`

#### Scenario: CA-8 más de 2 MB

- **GIVEN** Dado una sesión de admin y el token CSRF
- **WHEN** Cuando sube un PNG de 2,1 MB
- **THEN** Entonces recibe 413 con el mensaje `El archivo supera los 2 MB.`

#### Scenario: CA-9 el nombre del cliente no llega al disco

- **GIVEN** Dado una sesión de admin y el token CSRF
- **WHEN** Cuando sube un PNG válido con `nombre` igual a `../../app.png`
- **THEN** Entonces recibe 200, el archivo se guarda dentro de la carpeta de uploads con un nombre aleatorio y no se crea nada fuera de ella
