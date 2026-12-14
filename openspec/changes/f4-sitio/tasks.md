# Tasks

## 1. Aprobación y dependencias

- [x] 1.1 Confirmar la revisión de Alejo y la integración de `spec/f4-sitio` en `main` antes de escribir tests. Partir de `main` actualizado para `feat/f4-sitio`. Comenzar con CA-1, CA-2 y CA-7 a CA-10 sobre los resolvers integrados. Posponer la migración de CA-3 a CA-6 hasta que Kloster entregue `crearPedido` y `pedido` con sus campos relacionados.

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

- [x] 2.1 Escribir CA-1 y CA-2 de la tabla con Vitest y jsdom. Comprobar que fallen por el transporte o los datos del TP4 y guardar el commit rojo.
- [x] 2.2 Conectar `Menu` a `productos` (#16 y #23) mediante el cliente #14. Verificar ambos casos sin cambios y guardar el commit verde.

## 3. Sesión y reseñas

- [x] 3.1 Escribir CA-7 y CA-8. Verificar el fallo de recuperación de sesión e ingreso y guardar el commit rojo.
- [x] 3.2 Integrar `yo`, `login` y `logout` (#17). Verificar CA-7 y CA-8 sin cambios y guardar el commit verde.
- [ ] 3.3 Escribir CA-9 y CA-10. Verificar el fallo del listado o publicación por GraphQL y guardar el commit rojo.
- [ ] 3.4 Integrar `resenas` y `crearResena` (#18). Verificar CA-9 y CA-10 sin cambios y guardar el commit verde.

## 4. Carrito, alta y seguimiento

- [ ] 4.1 Comprobar que Kloster integró los resolvers de #7 y #8 en `main`. Conservar el flujo REST de pedidos hasta entonces. Ejecutar CA-3 como regresión del carrito y registrar su resultado real.
- [ ] 4.2 Escribir CA-4 a CA-6 y verificar que fallen por la falta de integración GraphQL. Guardar el commit rojo junto con CA-3.
- [ ] 4.3 Integrar `crearPedido` y `pedido` con el formulario y el detalle. Verificar CA-3 a CA-6 sin cambiar tests y guardar el commit verde.

## 5. Integración

- [ ] 5.1 En cada PR, correr Vitest sobre los criterios implementados y probar los flujos correspondientes contra la API real. Registrar los criterios, los commits rojo y verde y los resultados para Alejo. Repetir los tests después de cualquier refactor.
