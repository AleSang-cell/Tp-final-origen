## Context

En el TP4 estas operaciones están en `src/routes/admin.routes.ts` y `src/routes/reportes.routes.ts`. `usuarios.service` ya tiene `listar()` y `actualizar(id, cambios)` (devuelve `null` si el usuario no existe). La prueba de conexión vive dentro de la ruta: valida el host contra `HOSTS_PERMITIDOS` y ejecuta `spawn('ping', ['-c', '3', host], { shell: false })`. El reporte de REST filtra por un solo origen y no tiene fechas.

## Goals / Non-Goals

**Goals:** las cuatro operaciones de la funcionalidad 9 por GraphQL, solo para ADMIN, conservando las correcciones del TP4.

**Non-Goals:** el ABM de productos, el cambio de contraseña y el resumen de ventas (spec `f2-panel`), la subida de imágenes (spec `f2-imagenes`) y el panel (Naza).

## Decisions

### Resolvers (`admin.resolvers.ts`)

Cada resolver empieza con `requiereRol(ctx, 'admin')`, después valida con `validar()` y llama al service.

- `usuarios`: `usuarios.listar()`. Los campos de `Usuario` los resuelve `usuario.resolvers.ts` (spec `f2-sesion`).
- `cambiarRol`: si el id es el de `ctx.usuario`, `prohibido('No podés cambiar tu propio rol.')`. Si no, `usuarios.actualizar(id, { rol })`; `null` es `noEncontrado('El usuario no existe.')`. El rol ya llega validado por el enum y con su valor interno.
- `reportePorOrigen`: `reportes.ventasPorOrigen({ desde, hasta })`, convirtiendo `unidades` y `facturado` con `Number()`.
- `probarConexion`: `conexion.probarConexion(host)`.

### Reporte (`reportes.service.ts`, función nueva)

```sql
SELECT pr.variedad AS origen,
       SUM(pi.cantidad) AS unidades,
       SUM(pi.cantidad * pi.precio_unitario) AS facturado
  FROM pedido_items pi
  JOIN pedidos pe ON pe.id = pi.pedido_id
  JOIN productos pr ON pr.id = pi.producto_id
 WHERE pr.variedad IS NOT NULL
   AND pe.estado <> 'cancelado'
   AND pe.creado_en >= $1::timestamptz
   AND pe.creado_en < $2::timestamptz
 GROUP BY pr.variedad
 ORDER BY pr.variedad
```

El límite superior se calcula en JavaScript como el día siguiente a `hasta`, para incluir el día completo sin aritmética de fechas en SQL (que pg-mem no siempre soporta). Sin fechas, el service usa límites amplios (1970 y 3000) en lugar de parámetros nulos, para que la consulta sea siempre la misma. Las fechas se interpretan en UTC.

### Prueba de conexión (`services/conexion.service.ts`)

- `HOSTS_PERMITIDOS` se mueve acá. `admin.routes.ts` lo puede seguir teniendo hasta el cierre.
- `probarConexion(host, ejecutar = ejecutarPing)`: si el host no está en la lista, lanza `errorEntrada('Servidor no permitido.')` antes de ejecutar nada. Si está, llama a `ejecutar('ping', ['-c', '3', host], { shell: false })`; el ejecutor real usa `spawn` con esas opciones y resuelve con el código de salida.
- El ejecutor se puede reemplazar en los tests (CA-15): así no dependen de que exista `ping` ni de su sintaxis en Windows.

### Validación (`validaciones/admin.ts`)

| Entrada | Regla | Mensaje |
| --- | --- | --- |
| `usuarioId` | dígitos, mayor que 0 | Id de usuario inválido. |
| `desde`, `hasta` | `AAAA-MM-DD` y fecha real | Las fechas deben tener el formato AAAA-MM-DD. |
| `desde` y `hasta` juntos | `desde` menor o igual a `hasta` | La fecha desde no puede ser posterior a hasta. |
| `host` | texto de hasta 253 caracteres; la lista blanca la controla el service | Servidor no permitido. |

### Tests

| Archivo | Nivel | Criterios |
| --- | --- | --- |
| `tests/unit/admin-zod.test.ts` | unitario | CA-7, CA-11 y CA-12 |
| `tests/unit/conexion.test.ts` | unitario, con ejecutor falso | CA-13 y CA-14 (que no se ejecuta nada) y CA-15 |
| `tests/resolvers/admin.test.ts` | resolvers (`ejecutar`) | CA-3 a CA-6 y CA-8 a CA-10 |
| `tests/seguridad/tp4-admin.test.ts` | seguridad | CA-1, CA-2, CA-13 y CA-14 |

Los tests que crean pedidos o cambian roles restauran la base al terminar.

## Risks / Trade-offs

- **Pedidos de prueba con fecha fija** (CA-9): el test inserta los pedidos con `creado_en` explícito, sin depender del día en que se corre.
- **La lista blanca está duplicada** hasta el cierre (route REST y service). Al borrar REST queda solo la del service.
- **`ping` puede no estar instalado** en el contenedor: en ese caso `probarConexion` devuelve `false`, no un error interno.
