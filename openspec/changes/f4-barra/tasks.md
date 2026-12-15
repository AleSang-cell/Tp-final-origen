# Tasks

## 1. Aprobación y dependencias

- [x] 1.1 Confirmar la revisión de Alejo y la integración de `spec/f4-barra` en `main` antes de escribir tests. Partir de `main` actualizado para `feat/f4-barra`. Comprobar #14, los roles de #12 y los campos, permisos, orden y transiciones de #9 con Kloster. Confirmar el costo de los dos alias con Alejo.

| Criterio | Nombre del test | Archivo |
| --- | --- | --- |
| CA-1 | `CA-1: Exige sesión del personal` | `tests/unit/front/barra.test.ts` |
| CA-2 | `CA-2: Distingue consulta de operación` | `tests/unit/front/barra.test.ts` |
| CA-3 | `CA-3: Obtiene ambas listas con dos alias` | `tests/unit/front/barra.test.ts` |
| CA-4 | `CA-4: Ordena por fecha e ID en toda la cola` | `tests/unit/front/barra.test.ts` |
| CA-5 | `CA-5: Refresca sin superponer lecturas` | `tests/unit/front/barra.test.ts` |
| CA-6 | `CA-6: Avanza hasta LISTO y retira la tarjeta` | `tests/unit/front/barra.test.ts` |
| CA-7 | `CA-7: Evita duplicados y respuestas obsoletas` | `tests/unit/front/barra.test.ts` |
| CA-8 | `CA-8: Recupera la cola tras un conflicto o error` | `tests/unit/front/barra.test.ts` |
| CA-9 | `CA-9: Interrumpe el trabajo si vence el permiso` | `tests/unit/front/barra.test.ts` |

Si un test es incorrecto, corregir primero la spec en un commit propio. Cada bloque se puede verificar por separado cuando se cumplan sus dependencias.

## 2. Acceso del personal

- [x] 2.1 Escribir los tests de CA-1 a CA-2 indicados en la tabla. Comprobar el fallo esperado, registrar el motivo y guardar el commit rojo.
- [x] 2.2 Integrar acceso por cookie y controles por rol. Verificar CA-1 a CA-2 con los mismos tests y guardar el commit verde.

## 3. Cola unificada

- [x] 3.1 Escribir los tests de CA-3 a CA-5 indicados en la tabla. Comprobar el fallo esperado, registrar el motivo y guardar el commit rojo.
- [x] 3.2 Conectar la consulta con ambos alias, el orden global y un solo temporizador. Verificar CA-3 a CA-5 con los mismos tests y guardar el commit verde.

## 4. Avances y concurrencia

- [ ] 4.1 Escribir los tests de CA-6 a CA-9 indicados en la tabla. Comprobar el fallo esperado, registrar el motivo y guardar el commit rojo.
- [ ] 4.2 Integrar la mutación y proteger la cola de respuestas antiguas y errores. Verificar CA-6 a CA-9 con los mismos tests y guardar el commit verde.

## 5. Integración

- [ ] 5.1 Correr Vitest con reloj simulado y verificar la consulta real con pedidos intercalados y retiro sin mesa. Registrar resultados de CA-1 a CA-9 y enlaces a los commits en el PR para Alejo. Si se refactoriza, volver a ejecutar los tests.
