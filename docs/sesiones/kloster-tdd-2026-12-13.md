# Sesión de implementación con TDD: falla 30 (Kloster)

- **Persona:** Luciano Kloster (Fase 1).
- **Agente:** Claude Code, dentro del repositorio del TP final.
- **Fecha:** 13/12/2026.
- **Spec que se implementa:** `openspec/changes/f1-falla-30` (autorización en el campo `Mesa.pedidos`).
- **Commits del ciclo:** `b1c68d0` (rojo), `3909057` (verde) y `271ddda` (documentación). Antes, `08fb000` y `8360bae` cerraron el cambio `f1-sin-n-mas-1` (rojo y verde).

## Qué es este archivo

Es un **extracto** de la sesión real, tomado de la transcripción de Claude Code. Los mensajes de Luciano y de Claude están **textuales**. Las llamadas a herramientas están resumidas, y los resultados de los tests y del ataque, copiados tal cual.

Se dejó afuera lo que no es de este ciclo: el resto de la sesión (otras funcionalidades de la Fase 1) y datos personales de la máquina. Las rutas absolutas se acortaron a rutas del repositorio.

Muestra el orden que pide AGENTS.md: spec, test en rojo, commit del rojo, arreglo, verde, commit del verde. En el medio, la falla se observó a mano antes de corregirla.

---

## 1. Se relee la spec antes de escribir nada

Con el cambio anterior ya en verde (`feat: sin N+1 (verde)`, `8360bae`), el agente releyó la spec de la falla 30 y las tareas.

**Herramienta:** `git commit` del verde anterior, y lectura de `openspec/changes/f1-falla-30/specs/pedidos/spec.md`, `tasks.md` y la sección de la falla en `SEGURIDAD-GRAPHQL.md`.

La spec dice:

> Impedir que una consulta pública llegue a datos reservados al personal a través de una relación.
>
> Esta funcionalidad **no agrega ni cambia SDL**. Protege este campo:
>
> ```graphql
> type Mesa {
>   pedidos(estado: EstadoPedido): [Pedido!]! # BARISTA, MOZO, ADMIN
> }
> ```

## 2. Test en rojo

**Herramienta:** el agente escribió `tests/seguridad/falla-30.test.ts` (CA-1 a CA-5) y lo corrió **antes** de tocar el código de producción.

```text
     × CA-1: anonimo no llega a los pedidos de la mesa 24ms
     × CA-2: cliente no llega a los pedidos de la mesa 8ms
     × CA-4: un alias no saltea el control 6ms
AssertionError: expected undefined to be 'UNAUTHENTICATED' // Object.is equality
AssertionError: expected undefined to be 'FORBIDDEN' // Object.is equality
AssertionError: expected undefined to be 'UNAUTHENTICATED' // Object.is equality
 Test Files  1 failed (1)
      Tests  3 failed | 4 passed (7)
```

**Claude:**

> Commiteé `feat: sin N+1 (verde)` (`8360bae`) y escribí `tests/seguridad/falla-30.test.ts`, todavía sin commitear:
>
> - **3 en rojo (CA-1, CA-2 y CA-4):** un anónimo o un cliente puede ver los demás pedidos de la mesa. La falla queda demostrada.
> - **4 en verde (CA-3 y CA-5):** el personal ve los pedidos y cualquiera ve su número de mesa. El arreglo tiene que mantenerlo así.
>
> El arreglo es un `requiereRol` en `Mesa.pedidos`, antes del loader. **No pushees la rama hasta que esté.**
>
> La spec también pide observar la falla a mano en localhost para la sección 30 de `SEGURIDAD-GRAPHQL.md`. **Ahora es el momento**, porque todavía está abierta y esa evidencia sirve para el video. Necesita Docker levantado.
>
> ¿Commiteo como `test: falla 30 (rojo)` con el trailer?

**Luciano:**

> Sí, commiteá

**Herramienta:** `git commit -m "test: falla 30 (rojo)"` → `b1c68d0`. Sin push.

## 3. Observar la falla a mano antes de corregir

**Claude:**

> Para observar la falla a mano hace falta Docker, y ahora está apagado. Cuando lo abras, levanto el proyecto, reproduzco el ataque como anónimo y anoto la evidencia en la sección 30. Después aplico el arreglo.
>
> Ojo: tu base de Docker, si ya existía, no tiene la tabla `mesas`. Hay que recrearla con `docker compose down -v`, que **borra los datos locales** de este proyecto.
>
> ¿Abrís Docker Desktop y me confirmás que puedo borrar esos datos?

**Luciano:**

> Sí, ya está abierto

### El agente verifica antes de borrar

Antes de ejecutar `down -v`, el agente miró qué había en Docker:

**Claude:**

> Antes de borrar nada: los contenedores y el volumen que hay se llaman `cafeteria-origen`, no como esta carpeta. Verifico de dónde salieron.

Con `docker inspect` comprobó que los contenedores `origen_app` y `origen_db` y el volumen `cafeteria-origen_datos_origen` pertenecían a **otro proyecto** (el TP 4, en otra carpeta), no a este.

**Claude:**

> Esos contenedores son de tu **TP 4** (`Desktop\TP 4\cafeteria-origen`), así que no borro nada. Levanto este proyecto aparte, con otros nombres y el puerto 8090, y reproduzco la falla ahí.

**Herramienta:** un archivo `compose` de override fuera del repositorio (nombres de contenedor y red propios) y `docker compose -p tp-final-origen ... up -d --build --wait`. Quedó todo `healthy`.

### El ataque, sin arreglo

Un script crea dos pedidos en la mesa 4 (la «víctima» y el «atacante») y, **sin sesión**, consulta con el id del atacante:

```graphql
query A($id: ID!) {
  pedido(id: $id) { mesa { numero pedidos { id estado total items { cantidad producto { nombre } } } } }
}
```

Resultado:

```text
victima: 200 {"data":{"crearPedido":{"id":"1"}}}
atacante: 200 {"data":{"crearPedido":{"id":"2"}}}
ataque anonimo con id 2: 200 {"data":{"pedido":{"mesa":{"numero":4,"pedidos":[{"id":"1","estado":"PENDIENTE","total":5020,"items":[{"cantidad":1,"producto":{"nombre":"Espresso Pocillo Brasil"}}]},{"id":"2","estado":"PENDIENTE","total":6280,"items":[{"cantidad":1,"producto":{"nombre":"Espresso Mediano Brasil"}}]}]}}}}
```

**Claude:**

> Falla reproducida: un anónimo, con solo el id de su pedido, ve el pedido de la otra persona de la mesa. Aplico el arreglo y repito el mismo ataque.

## 4. Verde: el arreglo mínimo

Cambio en `src/graphql/resolvers/mesa.resolvers.ts` (6 líneas agregadas, 1 borrada): importar `requiereRol` y llamarlo al principio de `Mesa.pedidos`, antes de usar el loader.

```ts
  /**
   * Solo el personal (falla 30): a la mesa también se llega desde una consulta pública.
   * El filtro va en memoria: una sola consulta aunque haya alias con estados distintos.
   */
  pedidos: async (padre, { estado }, ctx) => {
    requiereRol(ctx, 'barista', 'mozo', 'admin');
```

Se reinició la app y se repitió **el mismo ataque**:

```text
ataque anonimo con id 2: 200 {"errors":[{"message":"Necesitás iniciar sesión.","locations":[{"line":1,"column":53}],"path":["pedido","mesa","pedidos"],"extensions":{"code":"UNAUTHENTICATED"}}],"data":{"pedido":{"mesa":null}}}
```

Y toda la batería, sin tocar ningún test:

```text
--- tests
 Test Files  42 passed (42)
      Tests  283 passed (283)
--- typecheck
--- seguridad
     × la aplicación NO se conecta con un superusuario de la base 3ms
 Test Files  1 failed | 11 passed (12)
      Tests  1 failed | 67 passed (68)
--- check
  ✔ Todos los controles críticos están cubiertos (37/37).
```

El único test en rojo es el viejo de `pg_roles` (pg-mem no tiene esa tabla). Ya estaba en rojo antes de este cambio.

**Claude:**

> La falla 30 está cerrada y documentada, sin commitear:
>
> - **Antes:** un anónimo veía el pedido de otra persona de la mesa 4.
> - **Después:** la misma consulta responde `UNAUTHENTICATED`.
> - **Verificación:** `npm test` 283 de 283, typecheck limpio, `check:security` 37 de 37 y `test:seguridad` 67 de 68 (el mismo `pg_roles`).
>
> De paso, la respuesta del ataque, antes del arreglo, mostró que los DataLoaders funcionan contra PostgreSQL real y no solo en pg-mem.
>
> **Queda un agujero que conviene que sepas explicar:** `pedido(id)` sigue siendo público y los ids son correlativos. Probando números se puede leer el pedido de cualquiera, de a uno. Es como está diseñada la spec del seguimiento, y lo anoté en la sección 30 como lo que cambiaríamos en un proyecto real.
>
> Tus contenedores del TP 4 quedaron intactos. Los de este proyecto siguen corriendo en `localhost:8090`.
>
> ¿Hago `feat: falla 30 (verde)` y `docs: sección 30 de seguridad`, con el trailer?

**Luciano:**

> Sí, hacelos

## 5. Commits

```text
271ddda docs: sección 30 de seguridad
3909057 feat: falla 30 (verde)
b1c68d0 test: falla 30 (rojo)
8360bae feat: sin N+1 (verde)
08fb000 test: sin N+1 (rojo)
```

La evidencia de antes y después quedó en la sección 30 de `SEGURIDAD-GRAPHQL.md`.

## Qué muestra esta sesión

- **Rojo antes que verde:** el test falló por la razón correcta (3 en rojo, 4 en verde) y se commiteó solo, antes del arreglo.
- **El test no se tocó para pasar:** el arreglo fue de código (`requiereRol`), no del test.
- **La falla se observó de verdad:** el ataque se ejecutó sobre PostgreSQL 16 antes y después, no solo en los tests.
- **El agente frenó antes de borrar:** comprobó de qué proyecto eran los contenedores y volúmenes y no tocó los del TP 4.
- **Límite declarado:** el agente avisó que `pedido(id)` sigue siendo enumerable por ids correlativos, y eso quedó escrito en la documentación.
