## 1. Spec

- [x] 1.1 PR de esta spec aprobado por Alejo antes del primer test, con el contrato confirmado por Naza.

## 2. Tests en rojo

- [x] 2.1 `tests/integracion/imagenes.test.ts`: CA-1 a CA-9. Commit `test: subida de imágenes (rojo)`.

- [x] 2.2 `tests/integracion/imagenes.test.ts`: iniciar sesión con la mutación `login` en lugar de `POST /api/auth/login`. No cambia ningún criterio: CA-1 a CA-9 siguen en verde. La hace Alejo en `f3-limpieza-rest`, coordinada con Gian, antes de borrar REST. Hecho por Alejo: commit `5d265e2`, PR #62.

## 3. Implementación en verde

- [x] 3.1 `src/routes/imagenes.routes.ts` (CA-1 a CA-9).
- [x] 3.2 Línea de montaje en `src/app.ts`, antes del `express.json` global (CA-2). Commit `feat: subida de imágenes (verde)`.

## 4. Cierre

- [x] 4.1 `npm test`, `npm run test:seguridad` y `npm run check:security` en verde.
- [x] 4.2 Avisar a Naza que la ruta está en `main` y a Alejo que `/api/admin/subir-archivo` se puede borrar en el cierre. Hecho en la descripción del PR #22; `/api/admin/subir-archivo` se borró en el PR #62.
- [x] 4.3 PR revisado por Alejo; archivar el cambio de OpenSpec al mergear. Hecho: PR #22.
