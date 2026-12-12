# Tasks

## 1. Aprobación y dependencias

- [ ] 1.1 Confirmar la revisión de Alejo y la integración de `spec/f4-sitio` en `main` antes de escribir tests. Partir de `main` actualizado para `feat/f4-sitio`. Verificar el cliente #14 y comprobar cada operación de #7, #8 o #12 con el backend integrado antes de reemplazar su flujo REST.

| Criterio | Nombre del test | Archivo |
| --- | --- | --- |
| CA-1 | `CA-1: Filtra el menú sin interpolar valores` | `tests/unit/front/sitio.test.ts` |
| CA-2 | `CA-2: Distingue menú vacío y fallo de carga` | `tests/unit/front/sitio.test.ts` |
| CA-3 | `CA-3: Recupera y edita el carrito` | `tests/unit/front/sitio.test.ts` |
| CA-4 | `CA-4: Crea un pedido de mesa o para retirar` | `tests/unit/front/sitio.test.ts` |
| CA-5 | `CA-5: Conserva el pedido rechazado` | `tests/unit/front/sitio.test.ts` |
| CA-6 | `CA-6: Sigue el pedido por su número` | `tests/unit/front/sitio.test.ts` |
| CA-7 | `CA-7: Recupera y cierra la sesión` | `tests/unit/front/sitio.test.ts` |
| CA-8 | `CA-8: Informa un ingreso rechazado` | `tests/unit/front/sitio.test.ts` |
| CA-9 | `CA-9: Lee y publica una reseña` | `tests/unit/front/sitio.test.ts` |
| CA-10 | `CA-10: Recupera el borrador tras un rechazo` | `tests/unit/front/sitio.test.ts` |

Si un test es incorrecto, corregir primero la spec en un commit propio. Cada bloque se puede verificar por separado cuando se cumplan sus dependencias.

## 2. Menú y filtros

- [ ] 2.1 Escribir los tests de CA-1 a CA-2 indicados en la tabla. Comprobar el fallo esperado, registrar el motivo y guardar el commit rojo.
- [ ] 2.2 Conectar `Menu` y los filtros en `app.js` a `productos` de Gian. Verificar CA-1 a CA-2 con los mismos tests y guardar el commit verde.

## 3. Carrito y pedido público

- [ ] 3.1 Escribir los tests de CA-3 a CA-6 indicados en la tabla. Comprobar el fallo esperado, registrar el motivo y guardar el commit rojo.
- [ ] 3.2 Integrar el carrito, `crearPedido` y `pedido` de Kloster con el formulario y el detalle. Verificar CA-3 a CA-6 con los mismos tests y guardar el commit verde.

## 4. Sesión y reseñas

- [ ] 4.1 Escribir los tests de CA-7 a CA-10 indicados en la tabla. Comprobar el fallo esperado, registrar el motivo y guardar el commit rojo.
- [ ] 4.2 Conectar ingreso, salida, recuperación de sesión y lectura y publicación de reseñas con Gian. Verificar CA-7 a CA-10 con los mismos tests y guardar el commit verde.

## 5. Integración

- [ ] 5.1 Ejecutar Vitest con jsdom para el archivo de la tabla. Confirmar en navegador compra, seguimiento y sesión con la API real. Registrar resultados de CA-1 a CA-10 y enlaces a los commits en el PR para Alejo. Si se refactoriza, volver a ejecutar los tests.
