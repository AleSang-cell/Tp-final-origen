# Tasks

## 1. Aprobación y dependencias

- [ ] 1.1 Confirmar la revisión de Alejo y la integración de `spec/f4-panel` en `main` antes de escribir tests. Partir de `main` actualizado para `feat/f4-panel`. Iniciar por CA-1, CA-2 y CA-6 a CA-10. CA-11 a CA-15 dependen del merge de #26. CA-3 a CA-5 dependen de los resolvers de Kloster. Ambos bloques pendientes son independientes.

| Criterio | Nombre del test | Archivo |
| --- | --- | --- |
| CA-1 | `CA-1: Restaura la sesión y la vista de pedidos` | `tests/unit/front/panel.test.ts` |
| CA-2 | `CA-2: Inicia y cierra sesión` | `tests/unit/front/panel.test.ts` |
| CA-3 | `CA-3: Muestra la lista sin pedir ítems` | `tests/unit/front/panel.test.ts` |
| CA-4 | `CA-4: Cambia solo el pedido elegido` | `tests/unit/front/panel.test.ts` |
| CA-5 | `CA-5: Evita cambios inválidos y recupera la fila` | `tests/unit/front/panel.test.ts` |
| CA-6 | `CA-6: Administra roles sin cambiar el propio` | `tests/unit/front/panel.test.ts` |
| CA-7 | `CA-7: Consulta ventas por origen` | `tests/unit/front/panel.test.ts` |
| CA-8 | `CA-8: Informa conectividad y retira diagnóstico` | `tests/unit/front/panel.test.ts` |
| CA-9 | `CA-9: Sube la imagen con el token de la sesión` | `tests/unit/front/imagenes.test.ts` |
| CA-10 | `CA-10: Informa fallos de carga sin duplicarla` | `tests/unit/front/imagenes.test.ts` |
| CA-11 | `CA-11: Guarda y da de baja productos` | `tests/unit/front/panel.test.ts` |
| CA-12 | `CA-12: Cambia la contraseña de la sesión` | `tests/unit/front/panel.test.ts` |
| CA-13 | `CA-13: Comparte el resumen de ventas` | `tests/unit/front/panel.test.ts` |
| CA-14 | `CA-14: Respeta los campos del formulario según el tipo` | `tests/unit/front/panel.test.ts` |
| CA-15 | `CA-15: Evita perder valores al editar` | `tests/unit/front/panel.test.ts` |

Si un test es incorrecto, corregir primero la spec en un commit propio. Cada bloque se puede verificar por separado cuando se cumplan sus dependencias.

## 2. Sesión y navegación

- [ ] 2.1 Escribir CA-1 y CA-2 con Vitest y jsdom, aislando la carga de pedidos para probar el ingreso y la navegación sin depender de Kloster. Comprobar el fallo esperado y guardar el commit rojo.
- [ ] 2.2 Usar `yo`, `login` y `logout` del #17 mediante el cliente #14. Verificar CA-1 y CA-2 sin cambios y guardar el commit verde.

## 3. Administración

- [ ] 3.1 Escribir CA-6 a CA-8, comprobar el fallo de los flujos actuales y guardar el commit rojo.
- [ ] 3.2 Conectar usuarios, cambio de rol, reporte y prueba de conexión del #20. Retirar diagnóstico. Verificar CA-6 a CA-8 sin cambios y guardar el commit verde.

## 4. Imágenes

- [ ] 4.1 Escribir CA-9 y CA-10 para la ruta del #22. Comprobar el fallo y guardar el commit rojo.
- [ ] 4.2 Centralizar la subida y el token en `graphql.js` e integrar el formulario. Verificar CA-9 y CA-10 sin cambios y guardar el commit verde.

## 5. Operaciones confirmadas por Gian

- [ ] 5.1 Verificar el merge del PR #26 en `main` y la presencia de los cinco resolvers. Para el ABM escribir CA-11, CA-14 y CA-15, comprobar el fallo y guardar el commit rojo.
- [ ] 5.2 Integrar alta, edición completa y baja lógica. Verificar CA-11, CA-14 y CA-15 sin cambios y guardar el commit verde.
- [ ] 5.3 Escribir CA-12 y CA-13, comprobar el fallo del cambio de contraseña y los indicadores y guardar el commit rojo.
- [ ] 5.4 Conectar `cambiarContrasena` y `resumenVentas`. Verificar CA-12 y CA-13 sin cambios y guardar el commit verde.

## 6. Pedidos

- [ ] 6.1 Verificar que Kloster integró `pedidos`, `cambiarEstadoPedido` y los campos de mesa. Escribir CA-3 a CA-5, comprobar el fallo y guardar el commit rojo.
- [ ] 6.2 Integrar listado y transiciones. Verificar CA-3 a CA-5 sin cambios y guardar el commit verde. Repetir CA-1 con el listado real.

## 7. Integración

- [ ] 7.1 En cada PR correr Vitest para los bloques implementados, verificar esos flujos con la API real y registrar la spec, los commits rojo y verde y los resultados para Alejo. Repetir las pruebas tras cualquier refactor.
