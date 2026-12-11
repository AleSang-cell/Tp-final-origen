# Tasks

## 1. Aprobación de la spec

- [ ] 1.1 Presentar el diff de `spec/f4-cliente` a Alejo. Verificar que la spec esté aprobada y mergeada antes de crear `feat/f4-cliente` desde `main` actualizado.

## 2. Tests en rojo (CA-1 a CA-8)

Todos los casos se escriben en `tests/unit/front/graphql-cliente.test.ts`. Cada nombre empieza con su identificador de criterio. Los casos con varias respuestas se pueden parametrizar con el mismo identificador.

| Criterio | Nombre del test |
| --- | --- |
| CA-1 | `CA-1: envía una operación nombrada con variables y credenciales del mismo origen` |
| CA-2 | `CA-2: devuelve data con valores nulos y envía variables vacías por defecto` |
| CA-3 | `CA-3: conserva el mensaje y el código de cada error GraphQL del contrato` |
| CA-4 | `CA-4: rechaza data parcial y conserva los errores en orden` |
| CA-5 | `CA-5: informa el estado y el mensaje del error HTTP de Apollo o Express` |
| CA-6 | `CA-6: usa el estado HTTP cuando el cuerpo es HTML` |
| CA-7 | `CA-7: informa la falla de red tras un solo intento` |
| CA-8 | `CA-8: informa una respuesta 200 inválida` |

- [ ] 2.1 Escribir los casos CA-1 a CA-8 con Vitest y jsdom. Correr `npm exec -- vitest run tests/unit/front/graphql-cliente.test.ts` y registrar el fallo esperado por la ausencia del cliente. Hacer el commit `test: cliente GraphQL (rojo)` con los tests.

## 3. Implementación en verde (CA-1 a CA-8)

- [ ] 3.1 Implementar en `src/public/js/graphql.js` el transporte y el resultado de éxito cubiertos por CA-1 y CA-2.
- [ ] 3.2 Implementar el tratamiento de respuestas y fallos cubierto por CA-3 a CA-8. Ejecutar `npm exec -- vitest run tests/unit/front/graphql-cliente.test.ts` y verificar CA-1 a CA-8 en verde con los tests del commit rojo. Hacer el commit `feat: cliente GraphQL (verde)` con la implementación.

Si un test está mal, corregir primero la spec en un commit propio. Esa corrección precede a cualquier ajuste del test.

## 4. Verificación y revisión

- [ ] 4.1 Si el cliente necesita refactor, aplicar el cambio y comprobar CA-1 a CA-8 en verde antes de hacer el commit de refactor.
- [ ] 4.2 Revisar el diff y correr `npm test`, `npm run test:seguridad`, `npm run check:security` y `npm run typecheck`. Registrar los resultados reales para la revisión de Alejo.
