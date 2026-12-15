# infraestructura-segura Specification

## Purpose

Conservar, sin depender de REST, los controles de infraestructura del TP4 de Cafetería Origen: cabeceras, diagnóstico, errores, cookie de sesión y cuenta de la base. No agrega ni cambia SDL.

## Requirements

### Requirement: Todas las respuestas llevan cabeceras de seguridad

El servidor MUST enviar las cabeceras de helmet y una Content Security Policy en todas sus respuestas. La política MUST permitir scripts y estilos solo del propio sitio y MUST NOT incluir `'unsafe-inline'`, `'unsafe-eval'` ni `*`.

#### Scenario: CA-1 · La página principal lleva las cabeceras

- **WHEN** (Dada la app, Cuando un cliente pide `GET /`)
- **THEN** (Entonces la respuesta trae `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy: no-referrer` y `Strict-Transport-Security`, y no trae `X-Powered-By`)

#### Scenario: CA-2 · La política solo confía en el propio sitio

- **WHEN** (Dada la respuesta del CA-1, Cuando se lee `Content-Security-Policy`)
- **THEN** (Entonces `default-src`, `script-src`, `style-src`, `connect-src`, `base-uri` y `form-action` valen exactamente `'self'`, `object-src` y `frame-ancestors` valen `'none'`, y ninguna directiva contiene `'unsafe-inline'`, `'unsafe-eval'` ni `*`)

#### Scenario: CA-3 · Las cabeceras cubren también la API y los archivos subidos

- **WHEN** (Dada la app, Cuando un cliente pide `POST /graphql`, `GET /api/salud` y `GET /uploads/no-existe.png`)
- **THEN** (Entonces las tres respuestas traen `Content-Security-Policy` y `X-Content-Type-Options: nosniff`, incluso el 404)

#### Scenario: CA-4 · HTTPS se fuerza solo en producción

- **WHEN** (Dada la app cargada con `NODE_ENV=production` y la app cargada en test, Cuando un cliente pide `GET /` a cada una)
- **THEN** (Entonces la política contiene `upgrade-insecure-requests` solo en la de producción)

### Requirement: La API no tiene operaciones de diagnóstico

El esquema de producción MUST NOT ofrecer datos del servidor, de su configuración ni de su entorno. Una operación que los pida MUST rechazarse en la validación.

#### Scenario: CA-5 · Ningún tipo expone datos del servidor

- **WHEN** (Dado el esquema de producción, Cuando se recorren los nombres de todos sus tipos, campos y argumentos)
- **THEN** (Entonces ninguno contiene `diagnostic`, `debug`, `entorno`, `config` ni `sistema`, sin distinguir mayúsculas)

#### Scenario: CA-6 · Pedir el diagnóstico en producción se rechaza

- **WHEN** (Dado el servidor GraphQL de producción, Cuando recibe `query D { diagnostico { entorno } }`)
- **THEN** (Entonces responde con `extensions.code` igual a `GRAPHQL_VALIDATION_FAILED` y sin `data`)

### Requirement: Los errores no exponen detalle interno ni HTML

Ninguna respuesta de error, de GraphQL o de Express, MUST contener el stack trace, texto SQL, rutas de archivos del servidor ni HTML recibido sin escapar.

#### Scenario: CA-7 · Un error real de la base no llega al cliente

- **WHEN** (Dada una base que rechaza toda consulta con `relation "pedidos_x" does not exist`, Cuando un cliente envía `POST /graphql` con `query Menu { productos { id } }`)
- **THEN** (Entonces recibe un único error con `message` «Error interno del servidor.» y `extensions` igual a `{ code: "INTERNAL_SERVER_ERROR" }`, y el cuerpo no contiene `pedidos_x`, `relation`, `stack` ni `.ts`)

#### Scenario: CA-8 · Una ruta inexistente de /api no refleja la URL

- **WHEN** (Dada la app, Cuando un cliente pide `GET /api/%3Cscript%3Ealert(1)%3C%2Fscript%3E`)
- **THEN** (Entonces recibe HTTP 404 con el JSON `{ "error": "Ruta no encontrada." }`)

#### Scenario: CA-9 · Una página inexistente no devuelve HTML sin escapar

- **WHEN** (Dada la app, Cuando un cliente pide `GET /%3Cscript%3Ealert(1)%3C%2Fscript%3E`)
- **THEN** (Entonces recibe HTTP 404 y el cuerpo no contiene `<script`)

#### Scenario: CA-10 · Un JSON ilegible en la ruta de imágenes da un mensaje fijo

- **WHEN** (Dada la app, Cuando un cliente envía `POST /api/admin/imagenes` con `Content-Type: application/json` y el cuerpo `{"nombre": <script>`)
- **THEN** (Entonces recibe HTTP 400 con el JSON `{ "error": "Solicitud inválida." }`)

### Requirement: La cookie de sesión es segura en producción

La cookie `sid` MUST llevar `Secure` en producción y MUST NOT llevarla fuera de producción, para que el sitio funcione por HTTP en localhost. Su valor MUST ser un identificador aleatorio de 32 bytes generado por el servidor.

#### Scenario: CA-11 · En producción la cookie lleva Secure

- **WHEN** (Dado el módulo de sesión cargado con `NODE_ENV=production`, Cuando se crea una sesión en una petición HTTP)
- **THEN** (Entonces `Set-Cookie` trae `sid` con `Secure`, `HttpOnly` y `SameSite=Lax`)

#### Scenario: CA-12 · Fuera de producción la cookie no lleva Secure

- **WHEN** (Dado el módulo de sesión cargado con `NODE_ENV=development`, Cuando se crea una sesión en una petición HTTP)
- **THEN** (Entonces `Set-Cookie` trae `sid` con `HttpOnly` y `SameSite=Lax`, sin `Secure`)

#### Scenario: CA-13 · El identificador es aleatorio

- **WHEN** (Dado el usuario `barista`, Cuando inicia sesión tres veces con la mutación `login`, cada vez desde un cliente nuevo)
- **THEN** (Entonces los tres valores de `sid` son distintos y cada uno tiene 64 caracteres hexadecimales)

### Requirement: La aplicación no usa el superusuario de la base

La aplicación MUST conectarse con una cuenta propia, sin privilegios de superusuario ni permiso para crear bases o roles. La configuración MUST verificarse siempre; los permisos reales MUST verificarse cuando los tests corren contra PostgreSQL.

#### Scenario: CA-14 · La configuración usa la cuenta de la aplicación

- **WHEN** (Dados `docker-compose.yml` y `src/config.ts`, Cuando se leen el `DB_USER` del servicio `app`, el `POSTGRES_USER` del servicio `db` y el usuario por defecto sin `DB_USER` en el entorno)
- **THEN** (Entonces `DB_USER` y el usuario por defecto son `origen_app`, y son distintos de `POSTGRES_USER`)

#### Scenario: CA-15 · El rol se crea sin privilegios

- **WHEN** (Dado `docker/initdb/02-usuario-aplicacion.sql` sin sus comentarios, Cuando se buscan las sentencias sobre roles y permisos)
- **THEN** (Entonces crea `origen_app`, y el archivo no contiene `SUPERUSER`, `CREATEDB`, `CREATEROLE`, `REPLICATION`, `BYPASSRLS`, `ALTER ROLE` ni `GRANT ALL`)

#### Scenario: CA-16 · En PostgreSQL real la cuenta no tiene privilegios

- **WHEN** (Dados los tests corriendo con `DB_EN_MEMORIA=0`, Cuando se consulta en `pg_roles` el rol de `current_user`)
- **THEN** (Entonces `rolsuper`, `rolcreatedb`, `rolcreaterole` y `rolbypassrls` son `false`. Con la base en memoria, el test figura como omitido, no como aprobado)

#### Scenario: CA-17 · Los scripts de la base están dentro del contenedor

- **WHEN** (Dados `Dockerfile` y `docker-compose.yml`, Cuando se revisan los archivos que recibe el servicio `app`)
- **THEN** (Entonces la imagen copia `docker/initdb` y el servicio monta `./docker/initdb` en `/app/docker/initdb` como solo lectura)
