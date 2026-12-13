# Proposal

## Why

Falla 31 · Mensajes que filtran el esquema. Cuando una operación está mal escrita, graphql-js agrega sugerencias como «Did you mean "cambiarRol"?». Con la introspección apagada (falla 25), un atacante puede reconstruir el esquema igual, probando nombres parecidos y leyendo las sugerencias, incluidas las operaciones de administración. La consigna pide sugerencias desactivadas en producción.

Una prueba a mano con Apollo 4.13 y graphql 16.15 encontró **siete vías** por las que sale una sugerencia: campo, argumento, valor de enum literal, campo de input literal, tipo de variable, valor de enum en variables y campo de input en variables.

- La opción de Apollo `hideSchemaDetailsFromClientErrors` limpia solo las cinco que nacen en la validación.
- **Las dos que vienen de las variables siguen saliendo** (por ejemplo, `Did you mean the enum value "PENDIENTE"?`).

**Responsable:** Alejo (Fase 3). **Revisa:** Naza.

## What Changes

- Se activa `hideSchemaDetailsFromClientErrors` en Apollo.
- Se agrega un plugin propio que quita «Did you mean…» del mensaje de **todo** error de la operación, incluidos los de variables, antes de responder.
- Las dos capas rigen en todos los entornos. La consigna exige producción, y desarrollo queda igual para que el comportamiento no dependa del entorno, en línea con los mensajes fijos de `f3-errores`.
- `f3-errores` reemplaza además esos mensajes por textos fijos. Esta falla deja su propia defensa, que sigue funcionando aunque `formatError` cambie.

**Comportamiento del TP4 que se conserva:** el TP4 no exponía estructura interna en los mensajes de error (fallas 21 y 22). Esta falla mantiene esa regla en GraphQL.

## Capabilities

### New Capabilities

- `sugerencias-graphql`: qué pistas sobre nombres del esquema pueden aparecer en los mensajes de error de la API, en cualquier entorno.

### Modified Capabilities

Ninguna.

## Impact

- **Archivos modificados (de Alejo):**
  - `src/graphql/seguridad.ts`: la función que limpia la sugerencia de un mensaje y el plugin que la aplica.
  - `src/graphql/servidor.ts`: `hideSchemaDetailsFromClientErrors: true` y el plugin, en `crearServidorApollo()`.
- **Tests nuevos:**
  - `tests/unit/quitar-sugerencias.test.ts`, unitario.
  - `tests/seguridad/falla-31-sugerencias.test.ts`, que cubre las siete vías y corre con `npm run test:seguridad`.
- **Depende de `f3-falla-25`:** el test crea el servidor para `production` con el parámetro de entorno de `crearServidorApollo()`.
- **Sin dependencias nuevas** y sin cambios en el esquema.
- **Documentación:** sección 31 de SEGURIDAD-GRAPHQL.md, en el PR del código.
