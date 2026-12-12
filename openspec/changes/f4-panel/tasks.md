# Tasks

## 1. Aprobación y dependencias

- [ ] 1.1 Confirmar la revisión de Alejo y la integración de `spec/f4-panel` en `main` antes de escribir tests. Partir de `main` actualizado para `feat/f4-panel`. Confirmar con Gian el alcance de `f2-panel` y de imágenes y con Kloster los campos de pedidos. Verificar #14 y cada resolver o ruta real antes de migrar su bloque.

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

Si un test es incorrecto, corregir primero la spec en un commit propio. Cada bloque se puede verificar por separado cuando se cumplan sus dependencias.

## 2. Acceso y pedidos

- [ ] 2.1 Escribir los tests de CA-1 a CA-5 indicados en la tabla. Comprobar el fallo esperado, registrar el motivo y guardar el commit rojo.
- [ ] 2.2 Integrar sesión, pestañas y pedidos con permisos por rol. Verificar CA-1 a CA-5 con los mismos tests y guardar el commit verde.

## 3. Administración

- [ ] 3.1 Escribir los tests de CA-6 a CA-8 indicados en la tabla. Comprobar el fallo esperado, registrar el motivo y guardar el commit rojo.
- [ ] 3.2 Conectar roles, reporte y prueba de conexión y eliminar diagnóstico. Verificar CA-6 a CA-8 con los mismos tests y guardar el commit verde.

## 4. Imágenes

- [ ] 4.1 Escribir los tests de CA-9 a CA-10 indicados en la tabla. Comprobar el fallo esperado, registrar el motivo y guardar el commit rojo.
- [ ] 4.2 Centralizar la subida en `graphql.js` e integrar su formulario. Verificar CA-9 a CA-10 con los mismos tests y guardar el commit verde.

## 5. Funciones sujetas a la decisión de f2-panel

- [ ] 5.1 Escribir los tests de CA-11 a CA-13 indicados en la tabla. Comprobar el fallo esperado, registrar el motivo y guardar el commit rojo.
- [ ] 5.2 Tras ratificación, integrar el ABM, la contraseña y los indicadores. Verificar CA-11 a CA-13 con los mismos tests y guardar el commit verde.

## 6. Integración

- [ ] 6.1 Correr Vitest para panel e imágenes y verificar con ADMIN el ingreso, la recarga de Pedidos y el cambio de una sola fila contra la API. Registrar resultados de CA-1 a CA-13 y enlaces a los commits en el PR para Alejo. Si se refactoriza, volver a ejecutar los tests.
