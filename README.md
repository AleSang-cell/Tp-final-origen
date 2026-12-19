# ☕ Cafetería Origen — de REST a GraphQL

Trabajo final de **Programación IV (UTN FRBB)**. Valentina abrió una cafetería de especialidad y necesita ordenar los pedidos que hoy anota en un cuaderno. El final migra la API REST del TP4 a GraphQL y conserva las correcciones de seguridad del práctico.

## Trabajo final

| Sección | Responsable | Estado |
| --- | --- | --- |
| Herramienta SDD | Naza | El equipo usa OpenSpec 2.3.0 con Claude Code. En la Fase 4, Naza también usó Codex. El contexto está en [openspec/config.yaml](openspec/config.yaml) y las reglas del agente en [AGENTS.md](AGENTS.md). |
| Levantar el proyecto | Alejo | Documentado abajo, con Docker. La API es GraphQL, en `POST /graphql`. |
| Pruebas | Alejo | Abajo están los comandos de las pruebas unitarias, de resolvers, de integración y de seguridad (Vitest), las E2E (Playwright) y el checklist. |
| Esquema SDL final | Gian | Copiado abajo, en [Esquema SDL final](#esquema-sdl-final). El archivo es `src/graphql/schema.graphql` (contrato congelado). Los tipos de TypeScript se generan con `npm run codegen` en `src/graphql/generado.ts`, que no se versiona. |
| Ejemplos de operaciones de pedidos | Kloster | `crearPedido`, `pedido`, `pedidos` y `cambiarEstadoPedido` en [docs/operaciones/pedidos.md](docs/operaciones/pedidos.md). |
| Ejemplos de operaciones de catálogo, sesión y administración | Gian | Catálogo, sesión, reseñas, administración, panel y subida de imágenes en [docs/operaciones/catalogo-sesion-admin.md](docs/operaciones/catalogo-sesion-admin.md), con variables, respuestas y errores. |

- [Seguridad GraphQL](SEGURIDAD-GRAPHQL.md)
- [Uso de IA](USO-DE-IA.md) y [sesiones con agentes](docs/sesiones/README.md)
- [Comparación REST vs. GraphQL](REST-VS-GRAPHQL.md)

La API REST del TP4 se eliminó. Toda la funcionalidad pasa por `POST /graphql`.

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
| Cola de la barra | http://localhost:8080/barra.html (con sesión de personal) |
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

Sin Docker, desde el host:

```bash
npm ci
npm test                 # unidades, resolvers e integración
npm run test:seguridad   # batería de seguridad
```

Con Docker:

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
├── docs/
│   ├── operaciones/            # ejemplos de cada operación GraphQL
│   ├── sesiones/               # sesiones exportadas con agentes
│   └── mediciones/             # capturas de REST vs. GraphQL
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
│   └── public/                 # sitio (index.html), panel (admin.html) y barra (barra.html)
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

### Esquema SDL final

Es el contenido de [`src/graphql/schema.graphql`](src/graphql/schema.graphql), sin los comentarios de cabecera. Los comentarios `#` de cada operación indican qué rol la puede usar; el control real lo hace cada resolver. Además:

- Los enums tienen valores internos iguales a los de la base (`PENDIENTE` es `abierto`, `ADMIN` es `admin`, `EXPRESO` es `espresso`): están en `src/graphql/resolvers/enums.ts`.
- `limite` acepta hasta 50 elementos.
- `resetear` y `sembrar` no están en este esquema: viven en `src/graphql/schema.test.graphql` y solo se cargan con `NODE_ENV=test`.

```graphql
enum TipoProducto { EXPRESO FILTRADO PASTELERIA }
enum EstadoPedido { PENDIENTE EN_PREPARACION LISTO ENTREGADO CANCELADO }
enum Rol { ADMIN BARISTA MOZO CLIENTE }

type Variedad { nombre: String! descripcion: String! }

type Producto {
  id: ID!
  tipo: TipoProducto!
  nombre: String!
  tamanio: String
  gramosCafe: Int
  variedad: Variedad
  precio: Int! # resultado de calcularPrecio(), en pesos
}

type ItemPedido { producto: Producto! cantidad: Int! subtotal: Int! }

type Mesa {
  id: ID!
  numero: Int!
  pedidos(estado: EstadoPedido): [Pedido!]! # BARISTA, MOZO, ADMIN (falla 30)
}

type Pedido {
  id: ID!
  mesa: Mesa # null = para retirar en la barra
  estado: EstadoPedido!
  items: [ItemPedido!]!
  total: Int!
  creadoEn: String! # ISO 8601
}

type Resena { id: ID! autor: String! texto: String! puntaje: Int! creadaEn: String! }
type Usuario { id: ID! usuario: String! rol: Rol! }
type ReporteOrigen { origen: String! unidades: Int! facturado: Int! }

type ProductoVendido { nombre: String! tipo: TipoProducto! unidades: Int! }
type UnidadesPorTipo { tipo: TipoProducto! unidades: Int! }
type ResumenVentas {
  facturado: Int!
  pedidos: Int!
  ticketPromedio: Int!
  masVendido: ProductoVendido
  unidadesPorTipo: [UnidadesPorTipo!]!
}

input FiltroProductos { tipo: TipoProducto origen: String texto: String precioMax: Int }
input ItemPedidoInput { productoId: ID! cantidad: Int! }
input NuevoPedidoInput { mesaId: Int items: [ItemPedidoInput!]! }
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
  productos(filtro: FiltroProductos, limite: Int): [Producto!]!
  producto(id: ID!): Producto
  pedido(id: ID!): Pedido
  pedidos(mesaId: Int, estado: EstadoPedido, limite: Int): [Pedido!]! # BARISTA, MOZO, ADMIN
  resenas: [Resena!]!
  reportePorOrigen(desde: String, hasta: String): [ReporteOrigen!]! # ADMIN
  resumenVentas: ResumenVentas! # ADMIN
  usuarios: [Usuario!]! # ADMIN
  yo: Usuario
}

type Mutation {
  login(usuario: String!, contrasena: String!): Usuario!
  logout: Boolean!
  crearPedido(input: NuevoPedidoInput!): Pedido!
  cambiarEstadoPedido(id: ID!, estado: EstadoPedido!): Pedido! # BARISTA, ADMIN
  crearResena(texto: String!, puntaje: Int!): Resena! # usuario logueado
  cambiarRol(usuarioId: ID!, rol: Rol!): Usuario! # ADMIN
  probarConexion(host: String!): Boolean! # ADMIN
  crearProducto(input: ProductoInput!): Producto! # ADMIN
  actualizarProducto(id: ID!, input: ProductoInput!): Producto! # ADMIN
  eliminarProducto(id: ID!): Producto! # ADMIN
  cambiarContrasena(nueva: String!): Boolean! # ADMIN, como en el TP4
}
```

### Reglas de negocio

`total de un pedido = Σ (calcularPrecio(producto) × cantidad)`
`calcularPrecio = gramos × precioPorGramo + precioBase`

Precio por gramo: Brasil 140 · Colombia 180 · Etiopía 240.
Precio base: espresso 2500 · filtrado 3200 · muffin 2500 · torta 4200.

El catálogo son **20 productos**: 9 espressos + 9 filtrados + 2 de pastelería.

---

## 5. Seguridad

- Fallas 1 a 24 del TP4: siguen corregidas y sus pruebas están en [`tests/seguridad/`](tests/seguridad) (archivos `tp4-*`).
- Fallas 25 a 32, propias de GraphQL: cada una explicada en [SEGURIDAD-GRAPHQL.md](SEGURIDAD-GRAPHQL.md), con sus pruebas en `tests/seguridad/` (archivos `falla-*`).

Seguimos las reglas del TP4: todo se observó contra `localhost` y a mano, sin scripts que automaticen ataques (los tests verifican las correcciones, no atacan). Cada falla tiene su reflexión sobre qué cambiaríamos en un proyecto real.
