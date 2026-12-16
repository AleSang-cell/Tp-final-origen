# Tasks

## 1. Aprobación y dependencias

- [x] 1.1 Confirmar la revisión de Alejo y la integración de `spec/f4-e2e` en `main` antes de escribir tests. Partir de `main` actualizado para `feat/f4-e2e`. La infraestructura aislada puede avanzar antes de los resolvers. Verificar #14, sitio, barra y las operaciones reales de #7 a #10 y #12 antes de los recorridos. La verificación global del frontend requiere también el panel.

| Criterio | Nombre del test | Archivo |
| --- | --- | --- |
| CA-1 | `CA-1: Excluye ambas mutaciones fuera de test` | `tests/unit/front/entorno-e2e.test.ts` |
| CA-2 | `CA-2: Impide operar sobre PostgreSQL real` | `tests/unit/front/entorno-e2e.test.ts` |
| CA-3 | `CA-3: Restablece y siembra datos reproducibles` | `tests/unit/front/entorno-e2e.test.ts` |
| CA-4 | `CA-4: El cliente crea y consulta un pedido` | `tests/e2e/pedido-cliente.e2e.ts` |
| CA-5 | `CA-5: La barista lleva a LISTO el pedido del cliente` | `tests/e2e/cola-barra.e2e.ts` |
| CA-6 | `CA-6: Renderiza datos y errores como texto` | `tests/seguridad/tp4-front.test.ts` |
| CA-7 | `CA-7: Centraliza el acceso a red` | `tests/seguridad/tp4-front.test.ts` |
| CA-8 | `CA-8: Mantiene las operaciones libres de interpolación` | `tests/seguridad/tp4-front.test.ts` |

Si un test es incorrecto, corregir primero la spec en un commit propio. Cada bloque se puede verificar por separado cuando se cumplan sus dependencias.

## 2. Aislamiento de los datos

- [x] 2.1 Escribir los tests de CA-1 a CA-3 indicados en la tabla. Comprobar el fallo esperado, registrar el motivo y guardar el commit rojo.
- [x] 2.2 Agregar solo el SDL de test y sus resolvers con la guarda de pg-mem. Verificar CA-1 a CA-3 con los mismos tests y guardar el commit verde.

## 3. Recorridos con la API real

- [x] 3.1 Escribir los tests de CA-4 a CA-5 indicados en la tabla. Comprobar el fallo esperado, registrar el motivo y guardar el commit rojo.
- [x] 3.2 Conectar la preparación de Playwright y las pantallas a la API real. Revisar cada estado con el ID del pedido. Verificar CA-4 a CA-5 con los mismos tests y guardar el commit verde.

## 4. Regresiones del frontend del TP4

- [x] 4.1 Escribir los tests de CA-6 a CA-8 indicados en la tabla. Comprobar el fallo esperado, registrar el motivo y guardar el commit rojo.
- [x] 4.2 Completar en los archivos públicos los ajustes detectados por las regresiones del TP4. Verificar CA-6 a CA-8 con los mismos tests y guardar el commit verde.

## 5. Integración

- [x] 5.1 Ejecutar `npm run typecheck`, la prueba de aislamiento con Vitest, `npm run test:seguridad` y `npm run test:e2e` por archivo y en conjunto. Confirmar que el segundo recorrido funciona solo. Registrar resultados de CA-1 a CA-8 y enlaces a los commits en el PR para Alejo. Si se refactoriza, volver a ejecutar los tests.
