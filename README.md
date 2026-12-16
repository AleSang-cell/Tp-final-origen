# ☕ Cafetería Origen — de REST a GraphQL

Trabajo final de **Programación IV (UTN FRBB)**. Valentina abrió una cafetería de especialidad y necesita ordenar los pedidos que hoy anota en un cuaderno. El final migra la API REST del TP4 a GraphQL y conserva las correcciones de seguridad del práctico.

## Trabajo final

| Sección | Responsable | Estado |
| --- | --- | --- |
| Herramienta SDD | Naza | El equipo usa OpenSpec 2.3.0 con Claude Code. En la Fase 4, Naza también usó Codex. El contexto está en [openspec/config.yaml](openspec/config.yaml) y las reglas del agente en [AGENTS.md](AGENTS.md). |
| Levantar el proyecto | Alejo | Documentado abajo, con Docker. La API es GraphQL, en `POST /graphql`. |
| Pruebas | Alejo | Abajo están los comandos de las pruebas unitarias, de resolvers, de integración y de seguridad (Vitest), las E2E (Playwright) y el checklist. |
| Esquema SDL final | Gian | `src/graphql/schema.graphql` (contrato congelado). Los tipos de TypeScript se generan con `npm run codegen` en `src/graphql/generado.ts`, que no se versiona. |
| Ejemplos de operaciones de pedidos | Kloster | `crearPedido`, `pedido`, `pedidos` y `cambiarEstadoPedido` en [docs/operaciones/pedidos.md](docs/operaciones/pedidos.md). |
| Ejemplos de operaciones de catálogo, sesión y administración | Gian | Catálogo, sesión, reseñas, administración y subida de imágenes en [docs/operaciones/catalogo-sesion-admin.md](docs/operaciones/catalogo-sesion-admin.md), con variables, respuestas y errores. Las operaciones del panel se suman con `f2-panel`. |
| Video de entrega | Kloster | Pendiente el enlace. |

- [Seguridad GraphQL](SEGURIDAD-GRAPHQL.md)
- [Uso de IA](USO-DE-IA.md) y [sesiones con agentes](docs/sesiones/README.md)
- [Comparación REST vs. GraphQL](REST-VS-GRAPHQL.md)

La API REST del TP4 se eliminó: las secciones 1 a 4 describen el proyecto actual. Las secciones 5 a 7 corresponden al TP4 de Redes y Seguridad. El práctico original partía de una aplicación deliberadamente vulnerable para observar y corregir fallas relacionadas con OWASP Top 10. Las referencias al estado inicial describen ese punto de partida didáctico.

---

## 1. Levantar el proyecto

Requisitos: **Docker Desktop** (o Docker Engine + Compose v2).

Desde la raíz del repositorio:

```bash
docker compose up -d --build
```

| Qué | Dónde |
|---|---|
| Sitio web | http://localhost:8080 |
| Panel de administración | http://localhost:8080/admin.html |
| API GraphQL | `POST` http://localhost:8080/graphql |
| Healthcheck | http://localhost:8080/api/salud |

> **Si el puerto 8080 está ocupado** (es muy común en máquinas con varios
> proyectos): `export APP_PORT=8090` (Linux/macOS) o `$env:APP_PORT=8090`
> (PowerShell) antes de `docker compose up -d`.

Otros comandos:

```bash
docker compose ps              # estado de los contenedores
docker compose logs -f app     # logs de la aplicación
docker compose restart app     # reiniciar tras editar código
docker compose down            # bajar los contenedores
docker compose down -v         # bajar TODO y borrar la base (volumen)
```

### Editar código

El código está **montado desde el host** (`./src`, `./tests`, `./scripts`), así que
se edita con el IDE y el contenedor toma los cambios al reiniciar:

```bash
docker compose restart app
```

### Correr los tests

| Comando | Qué prueba |
|---|---|
| `npm test` | Unidades, resolvers e integración HTTP (`tests/unit`, `tests/resolvers`, `tests/integracion`) |
| `npm run test:seguridad` | Las fallas del TP4 y las de GraphQL (`tests/seguridad`) |
| `npm run test:todo` | Las dos baterías juntas |
| `npm run test:e2e` | Los recorridos del cliente y de la barra en el navegador, con Playwright |

```bash
docker compose exec app npm test               # unidades, resolvers e integración
docker compose exec app npm run test:seguridad # batería de seguridad
npm run test:e2e                               # en el host, después de npm ci y npx playwright install chromium
```

Las pruebas usan una base **en memoria**: no tocan los datos de PostgreSQL. La
única que necesita la base real comprueba que la aplicación no use un
superusuario. Sin ella se omite, y se corre así:

```bash
docker compose exec -e DB_EN_MEMORIA=0 app npm exec -- vitest run tests/seguridad/tp4-infra.test.ts
```

### Correr la checklist de seguridad

```bash
docker compose exec app npm run check:security
```

Devuelve **1** si queda algún control crítico sin cubrir. Es el **análisis
estático** que complementa a la batería: mira el código, no ejecuta ataques.

---

## 2. Usuarios de prueba

| Usuario | Contraseña | Rol | Qué sirve para |
|---|---|---|---|
| `valentina` | `Valentina#Origen2026` | admin | La dueña del negocio |
| `barista` | `Barista#Origen2026` | barista | Usuario legítimo no administrador |
| `mozo` | `Mozo#Origen2026` | mozo | Personal de sala |
| `cliente` | `Cliente#Origen2026` | cliente | Usuario sin permisos de administración |

Las contraseñas se guardan hasheadas con bcrypt. No hay cuenta `admin` de fábrica.

---

## 3. Estructura

```
cafeteria-origen/
├── docker-compose.yml          # app + base de datos, red propia (10.89.0.0/24)
├── Dockerfile
├── docker/initdb/              # esquema SQL + usuario de mínimos privilegios
├── openspec/                   # specs y cambios (OpenSpec)
├── src/
│   ├── server.ts               # arranque
│   ├── app.ts                  # Express: cabeceras, GraphQL, sitio y rutas REST que quedan
│   ├── config.ts               # configuración
│   ├── db.ts                   # pool de PostgreSQL (en memoria para los tests)
│   ├── catalogo.ts             # catálogo y cálculo de precios
│   ├── inicializar.ts          # carga inicial de datos
│   ├── tipos.ts                # tipos compartidos (filas de la base, sesión)
│   ├── graphql/                # esquema SDL, resolvers, loaders, validaciones y límites
│   ├── middleware/             # sesión, rol, token anti-CSRF, errores
│   ├── routes/                 # imagenes.routes.ts: subida de imágenes
│   ├── services/               # lógica de negocio y consultas SQL
│   └── public/                 # el sitio web (HTML + CSS + JS)
├── tests/
│   ├── unit/                   # funciones, validaciones y front
│   ├── resolvers/              # operaciones GraphQL, sin HTTP
│   ├── integracion/            # peticiones HTTP
│   ├── seguridad/              # fallas del TP4 (tp4-*) y de GraphQL (falla-*)
│   ├── e2e/                    # Playwright
│   └── helpers/
└── scripts/check-security.ts   # checklist de seguridad (npm run check:security)
```

---

## 4. API

La API es GraphQL, en `POST /graphql`. El contrato está en
[`src/graphql/schema.graphql`](src/graphql/schema.graphql), y hay ejemplos con
variables, respuestas y errores en
[pedidos](docs/operaciones/pedidos.md) y
[catálogo, sesión y administración](docs/operaciones/catalogo-sesion-admin.md).

```bash
curl http://localhost:8080/graphql \
  -H 'Content-Type: application/json' \
  -d '{"query":"{ productos(filtro: { tipo: PASTELERIA }) { nombre precio } }"}'
```

De REST quedan solo tres rutas. El resto de `/api` responde 404.

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/api/salud` | Healthcheck del contenedor |
| GET | `/api/csrf-token` | Token anti-CSRF para subir imágenes |
| POST | `/api/admin/imagenes` | Subida de imágenes del panel. Exige rol `admin` y el token en la cabecera `X-CSRF-Token` |

### Reglas de negocio

`total de un pedido = Σ (calcularPrecio(producto) × cantidad)`
`calcularPrecio = gramos × precioPorGramo + precioBase`

Precio por gramo: Brasil 140 · Colombia 180 · Etiopía 240.
Precio base: espresso 2500 · filtrado 3200 · muffin 2500 · torta 4200.

El catálogo son **20 productos**: 9 espressos + 9 filtrados + 2 de pastelería.

---

## 5. Las fallas que hay que encontrar

Están alineadas con las planillas de seguridad del apunte y con OWASP Top 10.
La tabla es un resumen; el **inventario detallado con archivo y línea** está en
[`VULNERABILIDADES.md`](VULNERABILIDADES.md).

> La tabla y los dos documentos describen el **TP4 original**: varios archivos
> que nombran (`routes/`, `tests/`) ya no existen. Las fallas están corregidas y
> sus pruebas actuales están en `tests/seguridad/`.

| # | Falla | Dónde | Control del checklist |
|---|---|---|---|
| 1 | **Inyección SQL** en el login | `services/usuarios.service.ts` | SQLI-01/02 |
| 2 | **Inyección SQL** en los filtros del catálogo | `services/catalogo.service.ts` | SQLI-01/02 |
| 3 | **Inyección SQL** en el filtro por mesa | `services/pedidos.service.ts` | SQLI-01/02 |
| 4 | **Inyección SQL** en el reporte por origen | `services/reportes.service.ts` | SQLI-01/02 |
| 5 | **XSS reflejado** en el buscador y en los mensajes de error | `public/js/app.js`, `routes/` | XSS-01/02 |
| 6 | **XSS almacenado** en las reseñas | `public/js/app.js` | XSS-01/02 |
| 7 | **XSS de DOM** en el panel | `public/js/admin.js` | XSS-01 |
| 8 | **CSRF** en todos los formularios que cambian estado | `routes/` | CSRF-01/02 |
| 9 | **Validación débil**: cantidades negativas, sin límites | `services/pedidos.service.ts` | VAL-01/02/03 |
| 10 | **Subida de archivos sin restricciones** (ni extensión, ni MIME, ni tamaño) | `routes/admin.routes.ts` | VAL-04/05 |
| 11 | **Contraseñas en texto plano** | `services/usuarios.service.ts`, `inicializar.ts` | AUTH-01/02/03 |
| 12 | **Sin protección contra fuerza bruta** | `routes/auth.routes.ts` | AUTH-04 |
| 13 | **Cookie de sesión sin HttpOnly/Secure/SameSite** | `middleware/sesion.ts` | AUTH-05/06 |
| 14 | **ID de sesión predecible** (contador) | `middleware/sesion.ts` | AUTH-07/08 |
| 15 | **Sesiones que nunca expiran** | `middleware/sesion.ts` | AUTH-09/10 |
| 16 | **Logout que no invalida la sesión en el servidor** | `routes/auth.routes.ts` | AUTH-11 |
| 17 | **Enumeración de usuarios** en el login | `routes/auth.routes.ts` | AUTH-12 |
| 18 | **Autorización ausente**: cualquier usuario entra al panel | `routes/admin.routes.ts` | AUTH-14 |
| 19 | **Escalada de privilegios**: cualquiera se cambia el rol a admin | `routes/admin.routes.ts` | AUTH-15 |
| 20 | **Inyección de comandos** en "probar conexión" | `routes/admin.routes.ts` | CMD-01/02/03 |
| 21 | **Exposición de secretos** por `/api/_diagnostico` | `routes/debug.routes.ts` | CFG-03/04 |
| 22 | **Stack traces al cliente** | `middleware/errores.ts` | VAL-06 |
| 23 | **Sin cabeceras de seguridad** (helmet, CSP) | `app.ts` | XSS-03 / CFG-01 |
| 24 | **Base de datos sin contraseña y con el superusuario** | `docker-compose.yml` | SQLI-03/05 |

Los detalle de cada falla, cómo observarlas **sin automatizar** y cómo
corregirlas están en:

- **[`VULNERABILIDADES.md`](VULNERABILIDADES.md)** — **catálogo completo** con la
  ubicación exacta (archivo y línea) de las 28 fallas, por qué ocurre cada una,
  cómo se observa a mano y qué control del checklist cubre.
- **[`GUIA-PRACTICA.md`](GUIA-PRACTICA.md)** — para los alumnos.


El mapeo de cada falla a su test original está en
[`VULNERABILIDADES.md`](VULNERABILIDADES.md) (columna *Test que la detecta*). El
reemplazo de cada uno de esos tests está en el design de la spec
`f3-limpieza-rest`, en [`openspec/changes/archive/`](openspec/changes/archive).

---

## 6. Reglas de la práctica

El apunte es explícito: **se observa y se defiende, no se automatiza**.

- Todo se hace **contra la instalación local** (`localhost`). Nunca contra sistemas ajenos.
- **No se escriben scripts que automatiquen ataques** (ni de fuerza bruta, ni de CSRF).
  La observación es manual, desde la interfaz.
- Cada práctica va acompañada de una **reflexión**: ¿qué habría que cambiar en un
  proyecto real para que esto no pasara?

---

## 7. Entregables del alumno

Copiar el link del repositorio en [`Documento de Google Sheet`](https://docs.google.com/spreadsheets/d/1pDqMmQXn5BgECrv8xF_jXD2uE_Iyz9xq38HmnOxnvBU/edit?gid=0#gid=0)
