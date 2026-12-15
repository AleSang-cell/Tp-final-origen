# Tasks

Orden: spec aprobada por Gian y mergeada → rama `feat/f3-tp4-infra` desde `main` actualizado → commit `test: infraestructura del TP4 (rojo)` → commit `feat: infraestructura del TP4 (verde)` → `refactor:` si hace falta. Ningún commit `feat` toca `tests/`.

## 1. Tests en rojo

- [ ] 1.1 `tests/seguridad/tp4-infra.test.ts`: CA-1 a CA-4 (cabeceras), con Supertest contra la app y, para CA-4, la app cargada en producción.
- [ ] 1.2 Mismo archivo: CA-5 y CA-6 (diagnóstico), con `buildSchema(leerEsquema('production'))` y `crearServidorApollo('production')`.
- [ ] 1.3 Mismo archivo: CA-7 a CA-10 (errores), con `agenteGraphQL()` y Supertest.
- [ ] 1.4 Mismo archivo: CA-11 a CA-13 (cookie e id de sesión).
- [ ] 1.5 Mismo archivo: CA-14 a CA-17 (cuenta de la base). CA-16 con `it.skipIf(enMemoria)`.
- [ ] 1.6 Verificar que `npm exec -- vitest run tests/seguridad/tp4-infra.test.ts` falla solo en CA-17 y omite solo CA-16.
- [ ] 1.7 Ver fallar cada test de regresión con un cambio temporal, anotar el resultado en el PR y deshacer el cambio:

  | Cambio temporal | Tiene que fallar |
  |---|---|
  | Quitar `app.use(helmet(…))` de `app.ts` | CA-1, CA-2, CA-3 y CA-4 |
  | Agregar `'unsafe-inline'` a `scriptSrc` | CA-2 |
  | `upgradeInsecureRequests: null` siempre | CA-4 |
  | Agregar `diagnostico: Diagnostico` con un campo `entorno` a `schema.graphql` | CA-5 y CA-6 |
  | Quitar `formatError` de `servidor.ts` | CA-7 |
  | Devolver `req.originalUrl` decodificada en `rutaNoEncontrada` | CA-8 |
  | Responder con `req.path` decodificado en un 404 HTML propio | CA-9 |
  | Devolver `err.message` en `manejadorErrores` | CA-10 |
  | `secure: false` y después `secure: true` en `sesion.ts` | CA-11 y después CA-12 |
  | Id de sesión con un contador | CA-13 |
  | `DB_USER: postgres` en `docker-compose.yml` | CA-14 |
  | `CREATE ROLE origen_app SUPERUSER LOGIN …` | CA-15 |

- [ ] 1.8 Commit `test: infraestructura del TP4 (rojo)` con el trailer `Co-Authored-By`.

## 2. Implementación en verde

- [ ] 2.1 `Dockerfile`: `COPY docker/initdb ./docker/initdb`. `docker-compose.yml`: montar `./docker/initdb:/app/docker/initdb:ro` en el servicio `app`. Verificar CA-17 en verde con el test de la tarea 1.5.
- [ ] 2.2 Commit `feat: infraestructura del TP4 (verde)` sin cambios en `tests/`.

## 3. Verificación

- [ ] 3.1 `npm test`, `npm run typecheck` y `npm run check:security` en verde. En `npm run test:seguridad`, el único rojo admitido es el test legacy de `pg_roles`, que falla desde antes y reemplazan CA-14 a CA-16.
- [ ] 3.2 Con `docker compose up -d --build`, correr `docker compose exec -e DB_EN_MEMORIA=0 app npm exec -- vitest run tests/seguridad/tp4-infra.test.ts`. Verificar que CA-16 corre y pasa, y guardar la salida en el PR.
- [ ] 3.3 Con el mismo contenedor, verificar que `docker compose exec app npm test` funciona, como indica el README.

## Workflow follow-up

- Abrir el PR de `feat/f3-tp4-infra` a `main` para que lo revise Gian. Avisar al grupo que hay que reconstruir la imagen.
- Al mergear, archivar el cambio con `openspec archive f3-tp4-infra`.
- En el PR de limpieza de REST, anotar que los controles de infraestructura de `tests/legacy/seguridad/seguridad.test.ts` quedan reemplazados por `tests/seguridad/tp4-infra.test.ts`.
