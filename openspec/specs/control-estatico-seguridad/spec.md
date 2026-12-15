# control-estatico-seguridad Specification

## Purpose

Definir qué revisa el checklist estático de Cafetería Origen (`npm run check:security`) para que siga siendo útil y quede en verde antes, durante y después de borrar la API REST. No agrega ni cambia SDL.

En esta spec, **quedan rutas REST** significa que `src/routes` tiene algún archivo además de `imagenes.routes.ts` y `debug.routes.ts`. La **limpieza** borra las siete rutas REST (`admin`, `auth`, `comentarios`, `debug`, `pedidos`, `productos` y `reportes`), `src/validacion.ts`, y sus imports y montajes en `src/app.ts`.

## Requirements

### Requirement: El script se puede importar sin ejecutarse

El checklist MUST correr solo cuando el archivo se ejecuta como programa. Al importarse MUST NOT imprimir ni cambiar el código de salida del proceso. MUST poder evaluarse sobre una carpeta raíz distinta de la del proyecto.

#### Scenario: CA-1 · Importar no ejecuta

- **WHEN** (Dado un test, Cuando importa `scripts/check-security.ts`)
- **THEN** (Entonces no se imprime nada, `process.exitCode` no cambia y quedan disponibles la lista de controles y las funciones para evaluarlos)

#### Scenario: CA-2 · El comando sigue funcionando

- **WHEN** (Dado el repositorio, Cuando se ejecuta `scripts/check-security.ts` como programa)
- **THEN** (Entonces imprime el checklist y termina con código 0)

#### Scenario: CA-3 · Un control crítico en falta da código 1

- **WHEN** (Dada una copia del proyecto con `introspection: true`, Cuando se evalúa el checklist sobre esa copia)
- **THEN** (Entonces el resultado es el código de salida 1)

### Requirement: Un control no aprueba si falta lo que revisa

Un control MUST fallar si no existe alguna de las rutas que revisa, e indicar cuál, aunque existan las demás. CFG-03, que verifica una ausencia, es la única excepción.

#### Scenario: CA-4 · Falta una de dos rutas

- **WHEN** (Dada una copia del proyecto sin `src/graphql/validaciones/sesion.ts`, Cuando se evalúa AUTH-12, que también revisa `usuario.resolvers.ts`)
- **THEN** (Entonces AUTH-12 falla y el resumen nombra `src/graphql/validaciones/sesion.ts`)

### Requirement: Los controles revisan el código que queda después de REST

Los controles que hoy miran REST MUST revisar los archivos que quedan, los de la tabla de CA-7, y MUST fallar si la protección desaparece de ellos.

#### Scenario: CA-5 · Con REST todavía presente, todo en verde

- **WHEN** (Dado el repositorio antes de la limpieza, Cuando se evalúan todos los controles)
- **THEN** (Entonces todos pasan, también los recomendados)

#### Scenario: CA-6 · Después de la limpieza, todo en verde

- **WHEN** (Dada una copia del proyecto con la limpieza aplicada, Cuando se evalúan todos los controles)
- **THEN** (Entonces todos pasan, también los recomendados)

#### Scenario: CA-7 · Quitar una protección hace fallar su control

- **WHEN** (Dada, para cada control de esta tabla, una copia del proyecto sin la protección que exige, Cuando se evalúa ese control)
- **THEN** (Entonces el control falla)

| Control | Archivos | Qué exige |
|---|---|---|
| XSS-04 | `src/graphql/validaciones/resenas.ts` | el texto de la reseña tiene un máximo de 500 |
| VAL-01 | `admin.ts`, `catalogo.ts` y `pedidos.ts` de `src/graphql/validaciones/` | cada uno valida los ids con una expresión regular de solo dígitos |
| VAL-04 | `src/routes/imagenes.routes.ts` | la extensión se compara con `EXTENSIONES_PERMITIDAS` |
| VAL-05 | `src/routes/imagenes.routes.ts` | el tamaño se compara con `TAMANO_MAX` |
| AUTH-04 | `src/services/intentos.service.ts` | los fallos se comparan con el límite por cuenta y por IP |
| AUTH-11 | `src/graphql/resolvers/usuario.resolvers.ts` | se llama a `destruirSesion` |
| AUTH-12 | `usuario.resolvers.ts` y `src/graphql/validaciones/sesion.ts` | no aparecen mensajes que distingan usuario de contraseña |
| AUTH-14 | `admin`, `producto` y `usuario.resolvers.ts` | cada uno llama a `requiereRol(ctx, 'admin')` |
| AUTH-15 | `src/graphql/resolvers/admin.resolvers.ts` | se rechaza cambiar el propio rol |
| AUTH-16 (nuevo) | `src/graphql/resolvers/usuario.resolvers.ts` | el login llama a `estaBloqueado` y a `registrarFallo` |
| CMD-02 | `src/services/conexion.service.ts` | el comando corre con `spawn` |
| CMD-03 | `src/services/conexion.service.ts` | el host se compara con `HOSTS_PERMITIDOS` |

#### Scenario: CA-8 · Un archivo no tapa la falta en otro

- **WHEN** (Dada una copia del proyecto donde `producto.resolvers.ts` no llama a `requiereRol`, Cuando se evalúa AUTH-14)
- **THEN** (Entonces AUTH-14 falla, aunque `admin.resolvers.ts` y `usuario.resolvers.ts` sí lo llamen)

### Requirement: El diagnóstico no existe

CFG-03 MUST exigir que no haya rastro del diagnóstico REST: ni `src/routes/debug.routes.ts`, ni su import, ni el montaje de `/api/_diagnostico`. Mientras queden rutas REST, MUST aceptar el diagnóstico existente solo si exige el rol admin y no lee `process.env`, y MUST avisarlo en la salida. CFG-04 MUST exigir siempre que el esquema y los resolvers de GraphQL no tengan diagnóstico.

#### Scenario: CA-9 · Antes de la limpieza se tolera protegido

- **WHEN** (Dada una copia del proyecto con rutas REST y `debug.routes.ts` protegido, Cuando se evalúa CFG-03)
- **THEN** (Entonces pasa y su resumen avisa que el diagnóstico se retira con la limpieza)

#### Scenario: CA-10 · Antes de la limpieza no se tolera desprotegido

- **WHEN** (Dadas dos copias con rutas REST, una donde `debug.routes.ts` no exige el rol admin y otra donde lee `process.env`, Cuando se evalúa CFG-03 en cada una)
- **THEN** (Entonces falla en las dos)

#### Scenario: CA-11 · Una limpieza que olvida el archivo falla

- **WHEN** (Dada una copia con la limpieza aplicada salvo `debug.routes.ts`, Cuando se evalúa CFG-03)
- **THEN** (Entonces falla y nombra `src/routes/debug.routes.ts`, aunque el archivo siga protegido)

#### Scenario: CA-12 · Una limpieza que olvida el montaje falla

- **WHEN** (Dada una copia con la limpieza aplicada, pero con el montaje de `/api/_diagnostico` todavía en `src/app.ts`, Cuando se evalúa CFG-03)
- **THEN** (Entonces falla y nombra `src/app.ts`)

#### Scenario: CA-13 · GraphQL nunca tiene diagnóstico

- **WHEN** (Dada una copia con rutas REST y un campo `diagnostico` agregado a `Query` en `schema.graphql`, Cuando se evalúa CFG-04)
- **THEN** (Entonces falla)

### Requirement: El checklist cubre la API GraphQL y su cliente

El checklist MUST tener tres controles críticos nuevos: GQL-01, la introspección depende del entorno y está apagada en producción; GQL-02, no hay `any` en `src/graphql`, salvo en el archivo generado `generado.ts`; y GQL-03, solo `src/public/js/graphql.js` accede a la red.

#### Scenario: CA-14 · La introspección siempre encendida falla

- **WHEN** (Dadas dos copias, una con `introspection: true` y otra sin la opción, Cuando se evalúa GQL-01 en cada una)
- **THEN** (Entonces falla en las dos)

#### Scenario: CA-15 · Un any escrito a mano falla

- **WHEN** (Dada una copia con `const x: any = 1` en `src/graphql/contexto.ts`, Cuando se evalúa GQL-02)
- **THEN** (Entonces falla y nombra `src/graphql/contexto.ts` con su línea)

#### Scenario: CA-16 · El código generado y los comentarios no cuentan

- **WHEN** (Dada una copia cuyos únicos `any` están en `src/graphql/generado.ts` y en un comentario de `contexto.ts`, Cuando se evalúa GQL-02)
- **THEN** (Entonces pasa)

#### Scenario: CA-17 · Un acceso a la red fuera del cliente falla

- **WHEN** (Dadas tres copias donde `src/public/js/app.js` usa `fetch`, `XMLHttpRequest` o `sendBeacon`, Cuando se evalúa GQL-03 en cada una)
- **THEN** (Entonces falla en las tres)
