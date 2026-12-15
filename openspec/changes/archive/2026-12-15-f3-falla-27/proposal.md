# Proposal

## Why

Falla 27 · Consultas profundas. El esquema tiene un ciclo: `Pedido.mesa` lleva a una `Mesa`, y `Mesa.pedidos` vuelve a la lista de pedidos de esa mesa. Una consulta como `pedido { mesa { pedidos { mesa { pedidos { … } } } } }` se puede anidar sin fin, y cada nivel multiplica las filas que se piden a la base. Con un documento chico, alguien con sesión de personal agota la base. La consigna pide un límite de profundidad de 6, por ejemplo con `graphql-depth-limit`.

Una prueba a mano con Apollo 4.13, el esquema real y `graphql-depth-limit` 1.1.0 (ya instalada en la pieza 0.A) mostró que:

- Hoy no hay ningún límite: la profundidad solo la frena el tamaño del cuerpo.
- Con `depthLimit(6)` como regla de validación, una consulta de 6 niveles pasa y una de 7 se rechaza con HTTP 400 y `GRAPHQL_VALIDATION_FAILED`, antes de ejecutar. La librería sigue los fragmentos y corta los fragmentos cíclicos.
- El mensaje de la librería está en inglés y repite el nombre de la operación (`'Prof' exceeds maximum operation depth of 6`). Con `f3-errores`, el cliente recibe el mensaje fijo de validación.

**Responsable:** Alejo (Fase 3). **Revisa:** Naza.

## What Changes

- Una operación con más de **6 niveles** de anidamiento se rechaza en la validación, antes de ejecutar ningún campo, con HTTP 400 y `extensions.code` igual a `GRAPHQL_VALIDATION_FAILED`.
- Se usa `graphql-depth-limit` como regla de validación de Apollo, con el tope en una constante de `seguridad.ts`.
- Se agrega una declaración de tipos para la librería, que no trae los suyos.

**Comportamiento del TP4 que se conserva:** ninguno en particular. El REST del TP4 no tenía relaciones anidadas: esta falla nace con GraphQL. La autorización por campo de Kloster (falla 30) sigue igual: limita quién llega a `Mesa.pedidos`, y este cambio limita cuán hondo puede llegar cualquiera, incluido el personal.

## Capabilities

### New Capabilities

- `profundidad-graphql`: cuántos niveles de anidamiento acepta el servidor en una operación GraphQL, cómo se miden y cómo rechaza las que se pasan.

### Modified Capabilities

Ninguna.

## Impact

- **Archivos de Alejo:**
  - `src/graphql/seguridad.ts`: `LIMITE_PROFUNDIDAD` y `reglaProfundidad`.
  - `src/graphql/servidor.ts`: la regla en `validationRules` de `crearServidorApollo()`.
  - `src/graphql/graphql-depth-limit.d.ts` (nuevo): la declaración de tipos de la librería.
- **Tests nuevos:** `tests/seguridad/falla-27-profundidad.test.ts`.
- **Sin dependencias nuevas** (la librería ya está en `package.json`) y sin cambios en el esquema.
- **Otros integrantes:**
  - Naza: la consulta más honda del front es la de la barra, `pedidos { items { producto { nombre } } }`, con 3 niveles.
  - Kloster: ningún cambio. Sus field resolvers de `Mesa.pedidos` y `Pedido.mesa` hacen posible la consulta de la prueba manual.
  - Gian: ningún cambio.
- **Documentación:** sección 27 de SEGURIDAD-GRAPHQL.md, en el PR del código.
