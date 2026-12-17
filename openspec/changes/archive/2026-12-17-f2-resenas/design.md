## Context

La tabla `comentarios` tiene `autor`, `texto`, `calificacion` y `creado_en`. `comentarios.service.listar()` ya ordena por id descendente y `crear({ autor, texto, calificacion })` usa una consulta parametrizada. La ruta REST validaba autor de 2 a 40 caracteres y texto de 3 a 280.

## Goals / Non-Goals

**Goals:** `resenas` y `crearResena` por GraphQL con el autor tomado de la sesión.

**Non-Goals:** borrar reseñas (el esquema no lo ofrece) y la sección de reseñas del sitio (Naza).

## Decisions

- `resenas`: `comentarios.listarRecientes()`, que hace `ORDER BY id DESC LIMIT 50`. El 50 es una constante del service, no una entrada del usuario, así que no hace falta parámetro (CA-10).
- `crearResena`: `requiereSesion(ctx)`, `validar(esquemaResena, args)` y `comentarios.crear({ autor: usuario.nombre ?? usuario.username, texto, calificacion: puntaje })`.
- Campos de `Resena`: `puntaje` sale de `calificacion` y `creadaEn` de `creado_en.toISOString()`. Las filas viejas con columnas nulas devuelven `autor` y `texto` vacíos y `puntaje` 0, porque el esquema los declara no nulos.
- Validación (`validaciones/resenas.ts`): `texto` recortado de 1 a 500 caracteres; `puntaje` entero de 1 a 5. Los mensajes están en la spec.

### Tests

| Archivo | Nivel | Criterios |
| --- | --- | --- |
| `tests/unit/resenas-zod.test.ts` | unitario | CA-4, CA-5 y CA-6 |
| `tests/resolvers/resenas.test.ts` | resolvers (`ejecutar`) | CA-1, CA-2, CA-3, CA-7 y CA-10 |
| `tests/seguridad/tp4-resenas.test.ts` | seguridad | CA-8 y CA-9 |

## Risks / Trade-offs

- **El texto con HTML se guarda tal cual**. Escaparlo en el servidor rompería el texto legítimo (por ejemplo, «café < té») y no protege a otros clientes de la API. La defensa es pintarlo con `textContent`, que ya hace el sitio y que Naza conserva.
- **Sin límite de reseñas por usuario**: la consigna no lo pide. Se puede agregar más adelante con el mismo servicio de intentos.
