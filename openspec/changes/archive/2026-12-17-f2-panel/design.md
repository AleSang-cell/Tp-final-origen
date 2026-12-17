## Context

`catalogo.service` ya tiene `crear(datos)`, `actualizar(id, datos)` (pisa todas las columnas, incluida `activo`) y `eliminar(id)` (baja lógica). El nombre del producto es único en la base (error `23505`). `usuarios.cambiarPassword(id, nueva)` guarda el hash. `reportes.service` tiene funciones sueltas para cada indicador, sin excluir cancelados.

## Goals / Non-Goals

**Goals:** las operaciones que usa el panel del TP4 y que no están en el esquema de referencia.

**Non-Goals:** las pantallas del panel (Naza) y la subida de imágenes (spec `f2-imagenes`).

## Decisions

### Productos (`producto.resolvers.ts`)

- Las tres mutaciones empiezan con `requiereRol(ctx, 'admin')` y validan con `validar()`.
- La entrada se traduce a las columnas: `origen` a `variedad`, `tamanio` a `tamano`, `gramosCafe` a `gramos`, `precioBase` a `precio_base`, `precioPorGramo` a `precio_por_gramo` (0 si falta) y `descripcion` (texto vacío si falta).
- `actualizarProducto` busca primero con `obtenerActivo(id)` (spec `f2-catalogo`): si no existe o está dado de baja, `NOT_FOUND`. Así una edición no reactiva un producto dado de baja.
- Un error `23505` de la base se convierte en `errorEntrada('Ya existe un producto con ese nombre.')`.

### Validación del producto (`validaciones/catalogo.ts`)

| Regla | Mensaje |
| --- | --- |
| `nombre` recortado, de 2 a 80 caracteres | El nombre debe tener entre 2 y 80 caracteres. |
| `origen` en la lista blanca, si viene | El origen debe ser Brasil, Colombia o Etiopía. |
| café (`EXPRESO` o `FILTRADO`): `origen`, `tamanio` (1 a 30 caracteres) y `gramosCafe` (1 a 100) obligatorios | Un café necesita origen, tamaño y gramos. |
| `PASTELERIA`: sin `origen`, `tamanio` ni `gramosCafe` | La pastelería no lleva origen, tamaño ni gramos. |
| `precioBase` y `precioPorGramo` enteros de 0 a 1.000.000 | Los precios no pueden ser negativos. |
| `descripcion` hasta 300 caracteres | La descripción puede tener hasta 300 caracteres. |

### Contraseña (`usuario.resolvers.ts`)

`requiereRol(ctx, 'admin')`, validación de 12 a 128 caracteres y `usuarios.cambiarPassword(ctx.usuario.id, nueva)`. Devuelve `true`. La sesión actual sigue abierta.

### Resumen (`reportes.service.ts`, función nueva)

`resumenVentas()` hace las consultas de facturación, ticket promedio, más vendido y unidades por tipo con `WHERE estado <> 'cancelado'`, y devuelve números (`Number()`), con el promedio redondeado. Las funciones viejas quedan para REST hasta el cierre.

### Tests

| Archivo | Nivel | Criterios |
| --- | --- | --- |
| `tests/unit/panel-zod.test.ts` | unitario | CA-4, CA-5, CA-6 y CA-12 |
| `tests/resolvers/panel.test.ts` | resolvers (`ejecutar`) | CA-2, CA-3, CA-7 a CA-11 y CA-15 a CA-17 |
| `tests/seguridad/tp4-panel.test.ts` | seguridad | CA-1, CA-13, CA-14 y CA-18 |

Los tests que modifican productos, contraseñas o pedidos restauran la base al terminar.

## Risks / Trade-offs

- **Depende de una decisión pendiente**: si se sacan estas operaciones del esquema, el cambio se archiva sin implementar y se avisa a Naza.
- **`actualizarProducto` recibe todos los datos**: el panel del TP4 ya manda el formulario completo, así que no hace falta una edición parcial.
- **Cambiar la contraseña no cierra las otras sesiones del usuario**: igual que en el TP4. Se anota como mejora para un proyecto real.
