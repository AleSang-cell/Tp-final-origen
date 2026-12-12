# Tasks

## 1. Aprobación y dependencias

- [ ] 1.1 Confirmar la revisión de Alejo y la integración de `spec/f4-medicion` en `main` antes de escribir tests. Partir de `main` actualizado para `feat/f4-medicion`. Esperar el panel integrado y comprobar con la API real que el listado y el cambio de estado funcionan en la misma revisión.

| Criterio | Nombre del test | Archivo |
| --- | --- | --- |
| CA-1 | `CA-1: Conserva la referencia del TP4` | `tests/unit/front/medicion.test.ts` |
| CA-2 | `CA-2: Aísla la carga del listado` | `tests/unit/front/medicion.test.ts` |
| CA-3 | `CA-3: Aísla un único cambio de estado` | `tests/unit/front/medicion.test.ts` |
| CA-4 | `CA-4: Relaciona cada conteo con una captura distinta` | `tests/unit/front/medicion.test.ts` |
| CA-5 | `CA-5: Explica diferencias verificables por acción` | `tests/unit/front/medicion.test.ts` |

Si un test es incorrecto, corregir primero la spec en un commit propio. Cada bloque se puede verificar por separado cuando se cumplan sus dependencias.

## 2. Mediciones comparables

- [ ] 2.1 Escribir los tests de CA-1 a CA-3 indicados en la tabla. Comprobar el fallo esperado, registrar el motivo y guardar el commit rojo.
- [ ] 2.2 Realizar las dos mediciones y documentar las solicitudes observadas, manteniendo la referencia de 0.D. Verificar CA-1 a CA-3 con los mismos tests y guardar el commit verde.

## 3. Evidencia y conclusiones

- [ ] 3.1 Escribir los tests de CA-4 a CA-5 indicados en la tabla. Comprobar el fallo esperado, registrar el motivo y guardar el commit rojo.
- [ ] 3.2 Adjuntar ambas capturas, contrastar manualmente las filas y completar el análisis en `REST-VS-GRAPHQL.md`. Verificar CA-4 a CA-5 con los mismos tests y guardar el commit verde.

## 4. Integración

- [ ] 4.1 Correr Vitest para el registro y revisar visualmente las cuatro capturas, los dos totales por tecnología y los enlaces del documento. Registrar resultados de CA-1 a CA-5 y enlaces a los commits en el PR para Alejo. Si se refactoriza, volver a ejecutar los tests.
