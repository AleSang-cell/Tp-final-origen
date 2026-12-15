# Tasks

Orden: spec aprobada por Naza y mergeada → rama `feat/f3-falla-32` desde `main` actualizado → commit `test: falla 32, tamaño del cuerpo (rojo)` → commit `feat: falla 32, tamaño del cuerpo (verde)` → `refactor:` si hace falta. Ningún commit `feat` toca `tests/`.

## 1. Tests en rojo

- [x] 1.1 `tests/integracion/tamano.test.ts`: CA-1 a CA-8 por HTTP contra la app. Para CA-3, mandar el gzip crudo sin que Supertest lo serialice como JSON. Verificar que `npm exec -- vitest run tests/integracion/tamano.test.ts` falla en CA-1, CA-2, CA-3, CA-6, CA-7 y CA-8, porque hoy la respuesta es `{"error": …}` sin `errors`, y que CA-4 y CA-5 pasan.
- [x] 1.2 Commit `test: falla 32, tamaño del cuerpo (rojo)` con el trailer `Co-Authored-By`.

## 2. Implementación en verde

- [x] 2.1 `src/graphql/seguridad.ts`: `LIMITE_CUERPO_GRAPHQL` y `manejarErroresCuerpo`, con un type guard sin `any` y respondiendo con `responderErrorGraphQL`, que se crea si `f3-falla-29` todavía no está.
- [x] 2.2 `src/graphql/servidor.ts`: `express.json({ limit: LIMITE_CUERPO_GRAPHQL })` y `manejarErroresCuerpo` al final de la cadena de `/graphql` en `montarGraphQL()`. Verificar CA-1 a CA-8 en verde con el test de la tarea 1.1.
- [x] 2.3 Commit `feat: falla 32, tamaño del cuerpo (verde)` sin cambios en `tests/`.

## 3. Verificación y documentación

- [x] 3.1 `npm test`, `npm run test:seguridad`, `npm run typecheck` y `npm run check:security` en verde. Verificar en especial que los tests legacy de REST que mandan cuerpos grandes o JSON roto a `/api` siguen respondiendo como antes. Cierre (15/12): los tests legacy se eliminaron en `f3-limpieza-rest`. Esos casos los cubren hoy, en la única ruta REST con cuerpo, el CA-8 de `tests/integracion/imagenes.test.ts` (413) y el CA-10 de `tests/seguridad/tp4-infra.test.ts` (JSON ilegible).
- [x] 3.2 Observar la falla a mano en localhost con `curl`, mandando un documento de 200 KB y otro comprimido con gzip. Antes del fix, la respuesta no tiene formato GraphQL. Después del fix, es 413 con `errors`. Guardar la evidencia.
- [x] 3.3 Sección 32 de SEGURIDAD-GRAPHQL.md: qué es, cómo se observó (incluido el caso gzip), cómo se corrigió, qué test la cubre y la reflexión para un proyecto real (por ejemplo, el límite también en el proxy inverso). Verificar que la sección ya no dice «Pendiente».

## Workflow follow-up

- Abrir el PR de `feat/f3-falla-32` a `main` para que lo revise Naza.
- Al mergear, archivar el cambio con `openspec archive f3-falla-32`.
