## Context

El TP4 maneja la sesión con una cookie `sid` y un mapa de sesiones en memoria (`src/middleware/sesion.ts`). La ruta `POST /api/auth/login` limita los intentos con `express-rate-limit`, que cuenta peticiones HTTP: con GraphQL, una sola petición puede llevar muchos `login` con alias y ese límite deja de servir. El contexto de GraphQL (pieza 0.C) ya trae `req`, `res` y el `usuario` de la sesión.

## Goals / Non-Goals

**Goals:** login, logout y yo por GraphQL, con la cookie del TP4 y un límite de intentos que cuente cada `login`.

**Non-Goals:** el tope de alias y de costo (Alejo, Fase 3), el cambio de contraseña (spec `f2-panel`) y el formulario de login del sitio (Naza).

## Decisions

### Resolvers (`usuario.resolvers.ts`)

- `login`: valida con Zod; pregunta a `intentos.estaBloqueado(ip, usuario)`; llama a `usuarios.autenticar()`. Si falla, `intentos.registrarFallo(ip, usuario)` y `noAutenticado('Usuario o contraseña incorrectos.')`. Si es correcta, `crearSesion(ctx.req, ctx.res, { id, username, rol, nombre })` y devuelve el usuario.
- `logout`: `destruirSesion(ctx.req)`, `limpiarCookieSesion(ctx.res)` y `true`.
- `yo`: `ctx.usuario` o `null`.
- `Usuario.usuario`: sale de `username`. `rol` usa los valores internos de enums.ts. No hay campo para la contraseña.

### Límite de intentos (`services/intentos.service.ts`)

- Dos contadores en memoria con vencimiento: por cuenta (`ip|usuario en minúscula, hasta 64 caracteres`), con tope 5, y por IP, con tope 30. La ventana es de 15 minutos desde el primer fallo, igual que en el TP4.
- Funciones: `estaBloqueado(ip, usuario)`, `registrarFallo(ip, usuario)` y `reiniciarIntentos()` para los tests. El reloj se puede inyectar (`ahora = Date.now`) para probar el vencimiento (CA-10) sin esperar.
- La IP sale de `ctx.req.ip`. En los tests de resolvers no hay IP, así que se usa `desconocida`.
- Como el chequeo vive en el resolver, cada `login` que se ejecuta pasa por él (CA-7). GraphQL ejecuta los campos de una mutación en orden, uno después del otro, y como `login` devuelve `Usuario!` (no nulo), el primer error corta la operación: los alias siguientes no se ejecutan. Por eso una operación con alias suma como mucho un intento fallido. El tope de alias de Alejo (falla 26) rechaza antes de ejecutar las operaciones con muchos alias.

### Validación (`validaciones/sesion.ts`)

`usuario` recortado, de 1 a 64 caracteres; `contrasena` tal como llega (una contraseña puede tener espacios), de 1 a 128. Si falta alguno, el mensaje es `Falta usuario o contraseña.`; si alguno es más largo, `Usuario o contraseña demasiado largos.`

### Tests

| Archivo | Nivel | Criterios |
| --- | --- | --- |
| `tests/unit/intentos.test.ts` | unitario, con reloj falso | CA-9 y CA-10 |
| `tests/resolvers/sesion.test.ts` | resolvers (`ejecutar`) | CA-2 a CA-4, CA-8 y CA-11 a CA-13 |
| `tests/integracion/sesion-cookie.test.ts` | HTTP (`agenteGraphQL`) | CA-1, CA-14, CA-15 y CA-16 |
| `tests/seguridad/tp4-sesion.test.ts` | seguridad | CA-5, CA-6 y CA-7 |

Cada archivo llama a `reiniciarIntentos()` antes de cada test.

## Risks / Trade-offs

- **Contadores en memoria**: se pierden al reiniciar el servidor y no se comparten entre instancias. Alcanza para el TP (una instancia). En un proyecto real irían en Redis o en la base.
- **Bloqueo de una cuenta por terceros**: alguien puede bloquear 15 minutos la cuenta de otro desde su IP. Como la clave incluye la IP, solo se bloquea esa combinación.
- **La ruta REST de login sigue con su propio límite** hasta el cierre; los contadores no se comparten.
