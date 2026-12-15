# Tasks

Orden: spec aprobada por Gian y mergeada → rama `refactor/f3-limpieza-rest` desde `main` actualizado → commits en el orden de abajo. Ningún commit `feat` ni `refactor` modifica un test nuevo.

## 1. Coordinación

- [x] 1.1 Gian aprueba esta spec, la corrección de `f2-imagenes` y el cambio en `intentos.service.ts` y `usuario.resolvers.ts`.
- [x] 1.2 Avisar al grupo los cambios de `package.json` y que la API REST se borra.

## 2. Migrar antes de borrar

- [x] 2.1 `tests/integracion/imagenes.test.ts`: iniciar sesión con la mutación `login`. CA-1 a CA-9 de `f2-imagenes` en verde. Commit `test: imágenes, inicia sesión por GraphQL`.
- [x] 2.2 `tests/resolvers/reglas-tp4.test.ts`: CA-5 a CA-7.
- [x] 2.3 `tests/integracion/rutas-rest.test.ts`: CA-8. `tests/seguridad/tp4-login.test.ts`: CA-9, CA-10 y CA-13.
- [x] 2.4 Ver fallar cada uno con un cambio temporal y deshacerlo:

  | Cambio temporal | Tiene que fallar |
  |---|---|
  | Cambiar el precio por gramo de Brasil en `src/catalogo.ts` | CA-5 |
  | `PASTELERIA: 'espresso'` en `enums.ts` | CA-6 |
  | `resumenVentas` cuenta solo los pedidos entregados | CA-7 |
  | Quitar `express.static` del sitio en `app.ts` | CA-8 |
  | Concatenar el usuario en `buscarPorUsername` y no comparar la contraseña | CA-9 |
  | Guardar la contraseña inicial sin hashear | CA-10 |
  | No registrar el fallo en `login` | CA-13 |

- [x] 2.5 Commit `test: reglas del TP4 sin REST (regresión)`.

## 3. Tests en rojo

- [x] 3.1 `tests/integracion/rutas-rest.test.ts`: CA-1 a CA-4. `tests/seguridad/tp4-login.test.ts`: CA-11 y CA-12. `tests/unit/intentos-devolucion.test.ts`: CA-14.
- [x] 3.2 Verificar que fallan los siete y por qué. Commit `test: limpieza de REST y límite simultáneo (rojo)`.

## 4. Implementación en verde

- [x] 4.1 `devolverIntento` en `intentos.service.ts` y la reserva en `login`; texto `detalle` de AUTH-16 en `scripts/check-security.ts`. Verificar CA-11 a CA-14, y los tests de `f2-sesion` y `f3-falla-26`. Commit `feat: límite de login con peticiones simultáneas (verde)`.
- [x] 4.2 Borrar las siete rutas y `src/validacion.ts`; limpiar `app.ts`, `csrf.ts`, `auth.ts` y `tipos.ts`. Verificar CA-1 a CA-4.
- [x] 4.3 Borrar `tests/legacy/`, actualizar los scripts de `package.json` y quitar `express-rate-limit` con `npm uninstall`.
- [x] 4.4 Commit `refactor: elimina la API REST del TP4 (verde)`.
- [x] 4.5 README.md: tests, estructura y API. Commit `docs: README sin la API REST`.

## 5. Verificación

- [x] 5.1 `npm test`, `npm run test:seguridad`, `npm run typecheck`, `npm run check:security` y `npm run test:e2e` en verde. `test:seguridad` solo omite CA-16 de `f3-tp4-infra`, y `check:security` da 41 de 41 sin el aviso de CFG-03.
- [x] 5.2 Buscar restos con `grep -rnE "/api/(auth|productos|pedidos|reportes|comentarios|_diagnostico)|express-rate-limit|validacion'|tests/legacy" src scripts package.json Dockerfile docker-compose.yml`: no queda ninguno en código, salvo el control CFG-03 de `scripts/check-security.ts`, que nombra el diagnóstico para prohibirlo.
- [x] 5.3 Con `docker compose up -d --build`, el contenedor queda `healthy`, el sitio carga y `npm test` pasa adentro.
- [x] 5.4 Redactar el PR con la tabla de tests, los cambios de `package.json` y la lista de funciones para Kloster y Gian.

## Workflow follow-up

- Al mergear, todos corren `npm ci` y `docker compose up -d --build`.
- Archivar el cambio con `openspec archive f3-limpieza-rest`.
