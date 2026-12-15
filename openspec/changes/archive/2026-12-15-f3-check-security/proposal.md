# Proposal

## Why

`npm run check:security` revisa archivos de REST que se borran al cierre. Se simuló la limpieza en una copia del repositorio (sin las siete rutas REST y sin `src/validacion.ts`, que solo usan esas rutas), y el script pasó de 37 de 37 controles críticos a **26 de 37**, más dos recomendados en falta:

| Motivo | Controles |
|---|---|
| El archivo revisado ya no existe | VAL-04, VAL-05, AUTH-11, AUTH-12, AUTH-14, AUTH-15, CMD-02, CMD-03, CFG-03, CFG-04 |
| El patrón solo aparecía en REST | AUTH-04, VAL-01 y XSS-04 |

VAL-01 y XSS-04 no estaban en el pedido original: aparecieron en la simulación. VAL-01 falla solo si la limpieza borra también `src/validacion.ts`.

La protección sigue existiendo en todos los casos, pero en otros archivos. Además, el script no revisa nada propio de GraphQL y no se puede testear, porque ejecuta todo al importarse.

**Responsable:** Alejo (Fase 3). **Revisa:** Gian, que es dueño de los resolvers y services que el script pasa a revisar.

## What Changes

- Los controles de REST pasan a revisar los archivos que quedan: `imagenes.routes.ts`, `conexion.service.ts`, `intentos.service.ts`, los resolvers y las validaciones.
- CFG-03 y CFG-04 pasan a verificar que el diagnóstico **no exista**. Mientras queden rutas REST, CFG-03 tolera el actual si sigue protegido; cuando se borre la última, lo exige ausente sin tocar el script.
- Cuatro controles nuevos: AUTH-16 (el login usa el límite de intentos), GQL-01 (introspección apagada en producción), GQL-02 (sin `any` en `src/graphql`) y GQL-03 (`fetch` solo en `src/public/js/graphql.js`).
- Un control falla si falta **cualquiera** de las rutas que revisa. Hoy falla solo si faltan todas.
- El script se puede importar sin que se ejecute, y tiene su test.

El total pasa de 42 a 46 controles, y los críticos de 37 a 41.

**Comportamiento del TP4 que se conserva:** el comando, el formato de salida, los ids existentes y el código de salida 1 si falla un control crítico.

## Capabilities

### New Capabilities

- `control-estatico-seguridad`: qué revisa `npm run check:security`, cuándo falla y cómo se comporta durante y después de la limpieza de REST.

### Modified Capabilities

Ninguna.

## Impact

- **Archivo de Alejo:** `scripts/check-security.ts`.
- **Test nuevo:** `tests/unit/check-security.test.ts`. Lo toma `npm test`.
- **Sin cambios** en `src/`, en el esquema ni en las dependencias.
- **Gian:** renombrar `HOSTS_PERMITIDOS`, `EXTENSIONES_PERMITIDAS`, `TAMANO_MAX`, `estaBloqueado` o `registrarFallo` obliga a actualizar el patrón del control.
- **Limpieza de REST:** este cambio se mergea antes. La limpieza no necesita tocar el script.
- **Documentación:** sección 25 de SEGURIDAD-GRAPHQL.md, que hoy propone el control de introspección como mejora futura.
