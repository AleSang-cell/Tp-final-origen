## 1. Spec

- [ ] 1.1 PR de esta spec aprobado por Alejo antes del primer test, con el contrato confirmado por Naza.

## 2. Tests en rojo

- [ ] 2.1 `tests/integracion/imagenes.test.ts`: CA-1 a CA-9. Commit `test: subida de imágenes (rojo)`.

## 3. Implementación en verde

- [ ] 3.1 `src/routes/imagenes.routes.ts` (CA-1 a CA-9).
- [ ] 3.2 Línea de montaje en `src/app.ts`, antes del `express.json` global (CA-2). Commit `feat: subida de imágenes (verde)`.

## 4. Cierre

- [ ] 4.1 `npm test`, `npm run test:seguridad` y `npm run check:security` en verde.
- [ ] 4.2 Avisar a Naza que la ruta está en `main` y a Alejo que `/api/admin/subir-archivo` se puede borrar en el cierre.
- [ ] 4.3 PR revisado por Alejo; archivar el cambio de OpenSpec al mergear.
