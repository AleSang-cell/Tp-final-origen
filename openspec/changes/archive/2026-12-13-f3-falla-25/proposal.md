# Proposal

## Why

Falla 25 · Introspección abierta en producción. Con la introspección habilitada, cualquiera descarga el esquema completo con una consulta `__schema`, incluidas las operaciones de administración (`cambiarRol`, `probarConexion`, `usuarios`), y sabe exactamente qué atacar. La consigna pide `introspection: false` con `NODE_ENV=production`, sin Sandbox ni Playground.

Una prueba a mano con Apollo 4.13 mostró dos cosas:

- La introspección hoy se apaga en producción solo por un valor por defecto de Apollo, que nadie fija ni prueba.
- La landing page **sigue activa en producción**: un `GET /graphql` desde el navegador devuelve una página HTML que carga el Sandbox de Apollo.

**Responsable:** Alejo (Fase 3). **Revisa:** Naza.

## What Changes

- La introspección (`__schema` y `__type`) queda habilitada o no según `NODE_ENV` de la configuración de la app. Con `production` se rechaza con `GRAPHQL_VALIDATION_FAILED`. En desarrollo y test sigue disponible.
- La landing page de Apollo (Sandbox o Playground) se deshabilita **en todos los entornos**. Un `GET /graphql` nunca devuelve HTML.
- `__typename` sigue funcionando en producción. No es introspección del esquema y lo usa el health-check de `/graphql`.
- El servidor se puede crear para un entorno dado. Así el test levanta la configuración de producción sin cambiar `NODE_ENV` del proceso de tests.

**Comportamiento del TP4 que se conserva:** el TP4 no exponía rutas de diagnóstico ni documentación de la API (fallas 21 y 22). Esta falla mantiene esa regla en GraphQL. `/api/salud` no cambia.

## Capabilities

### New Capabilities

- `introspeccion-graphql`: qué información sobre el propio esquema expone la API según el entorno. Cubre la introspección y las páginas de exploración.

### Modified Capabilities

Ninguna.

## Impact

- **Archivo modificado:** `src/graphql/servidor.ts` (de Alejo).
  - `crearServidorApollo()` y `montarGraphQL()` aceptan un entorno opcional, que por defecto es `config.nodeEnv`.
  - Se agrega `introspection` explícito y el plugin que deshabilita la landing page.
- **Test nuevo:** `tests/seguridad/falla-25-introspeccion.test.ts`, que corre con `npm run test:seguridad`.
- **Sin dependencias nuevas:** el plugin viene con `@apollo/server`. Sin cambios en el esquema.
- **Otros integrantes:**
  - `codegen` lee `schema.graphql` del disco, no usa introspección: no se ve afectado.
  - Los tests de resolvers y el helper `ejecutar()` corren con `NODE_ENV=test`, así que conservan la introspección.
- **Documentación:** sección 25 de SEGURIDAD-GRAPHQL.md (qué es, cómo se observó, cómo se corrigió y qué test la cubre), en el PR del código.
