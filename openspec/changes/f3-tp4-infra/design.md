# Design

## Context

Los controles ya funcionan en `src/`: helmet se configura en `app.ts`, la cookie en `middleware/sesion.ts` y los errores en `middleware/errores.ts` y `graphql/seguridad.ts`. Lo que falta es un test que no dependa de REST. Se probó cada punto en una copia del repositorio:

| Dato | Resultado |
|---|---|
| `GET /` en test y en producción | la misma CSP, con `upgrade-insecure-requests` solo en producción |
| Cookie con el módulo cargado en `production` y en `development` | `Secure` solo en producción |
| `pool.query` que rechaza, por HTTP | HTTP 200, `INTERNAL_SERVER_ERROR` y mensaje fijo |
| `GET /<script>` codificado, fuera de `/api` | 404 de Express en HTML, con la ruta codificada |
| Tests legacy de seguridad sin Docker | 28 de 29 en verde; falla solo el de `pg_roles` |
| Test legacy del superusuario contra PostgreSQL 16 | en verde: `origen_app` tiene `rolsuper`, `rolcreatedb`, `rolcreaterole` y `rolbypassrls` en `false` |

## Goals / Non-Goals

**Goals:**

- Cubrir lo que solo cubría `tests/legacy/seguridad/`, sin usar rutas REST que se van a borrar.
- Que `npm run test:seguridad` quede en verde sin Docker.
- Poder verificar los permisos reales contra PostgreSQL.

**Non-Goals:**

- Repetir los casos de `errores.test.ts`, `format-error.test.ts`, `tamano.test.ts` y `sesion-cookie.test.ts`.
- Cambiar la configuración de helmet, de la cookie o de los errores.
- Borrar `tests/legacy/`: es de la limpieza de REST.
- Correr toda la batería con `DB_EN_MEMORIA=0`: `tp4-panel` (CA-13) y `tp4-resenas` (CA-8) usan `restaurarBase()`, que solo funciona en memoria. Se comprobó que fallan y que dejan cambiada la contraseña de `valentina`.

## Decisions

**Un archivo, sin rutas que se borran.** Solo se usan `/`, `/graphql`, `/api/salud`, `/uploads`, `/api/admin/imagenes` y el 404 de `/api`. Todas siguen después de la limpieza, que tiene que conservar `app.use('/api', rutaNoEncontrada)`; si lo quita, CA-8 falla.

**Producción sin cambiar el proceso (CA-4, CA-11 y CA-12).** `config.nodeEnv` se lee al importar. El test usa `vi.resetModules()`, `vi.stubEnv('NODE_ENV', …)` e `import()` dinámico, y restaura el entorno al terminar.

- Para la cookie se carga solo `middleware/sesion.ts` y se llama a `crearSesion` desde una app de Express mínima. Así se lee el `Set-Cookie` real, sin base de datos.
- Para CA-4 se carga `app.ts` en producción. Crea un pool de PostgreSQL, pero `GET /` no consulta la base y `pg` no conecta hasta la primera consulta. El test cierra ese pool.

Alternativa descartada: buscar `secure:` en el archivo, como el test legacy. Seguiría en verde con `secure: false`.

**Error real de la base (CA-7).** `vi.spyOn(db.pool, 'query')` rechaza con un error como el de `pg`. Recorre resolver, Apollo y `formatError`, que es lo que el test unitario no prueba. Se silencia `console.error` durante el caso.

**Superusuario en dos niveles.**

- CA-14 y CA-15 leen los archivos, sin comentarios, y corren siempre. No se suma un parser de YAML: alcanza con buscar `DB_USER` y `POSTGRES_USER`, que aparecen una vez cada uno.
- CA-16 usa `it.skipIf(enMemoria)`, con `enMemoria` de `db.ts`. Se ve como omitido, así nadie lo confunde con un control aprobado.

Alternativa descartada: simular `pg_roles` en pg-mem. Probaría el simulacro, no los permisos.

**`docker/initdb` en el contenedor (CA-17).** La base no publica su puerto (SQLI-04), así que CA-16 corre dentro del contenedor:

```bash
docker compose exec -e DB_EN_MEMORIA=0 app npm exec -- vitest run tests/seguridad/tp4-infra.test.ts
```

Ahí hacen falta los scripts de `docker/initdb`: CA-15 lee uno, y `db.ts` lee `01-esquema.sql` para crear la base en memoria. Antes de #58 no estaban, y 17 de los 18 archivos de `test:seguridad` fallaban en el contenedor. CA-17 evita que se pierdan sin que nadie lo note.

Como CA-16 corre sobre la base local, este archivo no puede modificarla: no usa `restaurarBase()` ni crea, cambia o borra datos. `prepararBase()` solo agrega los usuarios y productos iniciales que falten.

**Todos los tests nacen en verde.** Fijan como regresión algo que ya funciona, igual que varios casos de `f3-csrf`, así que no hay commit de implementación. En lugar del rojo inicial, cada uno se ve fallar con un cambio temporal en el código o en la configuración (tabla en tasks.md), que no se commitea. CA-16 se comprueba aparte, contra PostgreSQL.

**SDL, resolvers, loaders y Zod.** No aplica: no hay operaciones ni argumentos nuevos.

## Risks / Trade-offs

- **[Riesgo] Nadie corre CA-16, porque por defecto se omite.** → La tarea 2.2 exige correrlo contra Docker y guardar la salida en el PR. CA-14 y CA-15 cubren la configuración en cada corrida.
- **[Riesgo] Un volumen viejo de PostgreSQL no refleja el SQL actual**, porque `initdb` corre una sola vez. → CA-16 mira los permisos reales. Si falla con los archivos bien, se recrea el volumen con `docker compose down -v`, que borra los datos locales.
- **[Trade-off] CA-2 compara valores exactos de la CSP.** Sumar un origen obliga a cambiar el test y la spec. → Es intencional: abrir la política tiene que ser una decisión revisada.
- **[Trade-off] CA-5 prohíbe palabras, no significados.** → Es una red de seguridad; la lista exacta de operaciones la fija `tests/unit/esquema.test.ts`.
- **[Dependencia] #58 tiene que estar en `main` antes de implementar.** → Sin él, CA-17 falla y CA-16 no se puede correr. Está en la primera línea de tasks.md.
