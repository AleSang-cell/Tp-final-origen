## 1. Spec

- [x] 1.1 PR de esta spec aprobado por Alejo antes del primer test.

## 2. Tests en rojo

- [x] 2.1 `tests/unit/intentos.test.ts`: CA-9 y CA-10. Commit `test: sesión (rojo)`.
- [x] 2.2 `tests/resolvers/sesion.test.ts`: CA-2 a CA-4, CA-8 y CA-11 a CA-13. Mismo commit.
- [x] 2.3 `tests/integracion/sesion-cookie.test.ts`: CA-1 y CA-14 a CA-16. Mismo commit.
- [x] 2.4 `tests/seguridad/tp4-sesion.test.ts`: CA-5 a CA-7. Mismo commit.

## 3. Implementación en verde

- [x] 3.1 `src/services/intentos.service.ts` (CA-6 a CA-10).
- [x] 3.2 `src/graphql/validaciones/sesion.ts` (CA-4).
- [x] 3.3 `login`, `logout`, `yo` y `Usuario.usuario` en `src/graphql/resolvers/usuario.resolvers.ts` (CA-1 a CA-16). Commit `feat: sesión (verde)`.

## 4. Cierre

- [x] 4.1 `npm test`, `npm run test:seguridad`, `npm run typecheck` y `npm run check:security` en verde.
- [x] 4.2 Ejemplos de `login`, `yo` y `logout` en la fila del README de catálogo, sesión y administración. Hecho en `docs/operaciones/catalogo-sesion-admin.md` (PR #24); la fila del README enlaza ahí.
- [x] 4.3 Avisar a Naza y a Alejo que `login` ya está en `main`. Hecho: el front y los tests de `f3-limpieza-rest` ya usan `login`.
- [x] 4.4 PR revisado por Alejo; archivar el cambio de OpenSpec al mergear. Hecho: PR #17.
