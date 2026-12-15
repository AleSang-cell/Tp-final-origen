# Design

## Context

`scripts/check-security.ts` tiene una lista de controles declarativos: cada uno busca una expresión regular en unos archivos, sin comentarios, y pide que esté `presente` o `ausente`. `imprimir()` se llama al final del archivo, así que importarlo ejecuta todo. La raíz del proyecto es una constante.

Comportamiento verificado que condiciona el diseño:

- **«El archivo no existe» falla solo si no queda ninguno.** Con dos rutas, una borrada y otra viva, el control sigue con la que queda y no avisa.
- **`presente` aprueba con un solo archivo que coincida.** Con tres resolvers, uno tapa a los otros.
- **Mover la ruta no alcanza en todos los casos.** El patrón actual de VAL-05 acepta cualquier `.length >`, y en `imagenes.routes.ts` coincide con `buffer.length >= 8`, que detecta la firma del PNG. El de CMD-03 coincide con solo declarar `HOSTS_PERMITIDOS`. Los dos aprobarían aunque se quitara el control.

Se armó un prototipo con los patrones de abajo. Dio todo en verde sobre el repositorio actual y sobre una copia con la limpieza aplicada, y al quitar cada protección probada falló solo su control.

## Goals / Non-Goals

**Goals:**

- Verde antes y después de la limpieza, sin que la limpieza toque el script.
- Que cada control falle de verdad si se quita la protección.
- Un script testeable sin cambiar cómo se usa.

**Non-Goals:**

- Reemplazar los tests de comportamiento (`tp4-*.test.ts`, `falla-*.test.ts`): el script mira texto, no ejecuta.
- Controles para alias, profundidad, costo, batching y tamaño: tienen sus tests, y no se pidieron.
- Ampliar SQLI-01 y XSS-02 a `src/graphql`: siguen en verde después de la limpieza.
- Borrar REST, y actualizar VULNERABILIDADES.md y GUIA-PRACTICA.md, que describen el TP4.

## Decisions

**Importable.** El archivo exporta `CONTROLES`, `evaluar(control, raiz = RAIZ)` y `ejecutar(raiz = RAIZ)`, que imprime y devuelve 0 o 1. Al final:

```ts
if (require.main === module) process.exitCode = ejecutar();
```

Se probó con `node --import tsx` (se ejecuta) y dentro de Vitest (no se ejecuta, porque ahí `require.main` es `undefined`). Alternativa descartada: partirlo en dos archivos. Cambiaría la ruta que citan el README y la guía, sin ganar nada.

**Tres opciones nuevas en `Control`:**

| Opción | Para qué | Quién la usa |
|---|---|---|
| `enCadaUno?: boolean` | el patrón `presente` tiene que estar en cada ruta | VAL-01, AUTH-14 |
| `excluir?: string[]` | rutas que no se revisan | GQL-02 (`generado.ts`), GQL-03 (`graphql.js`) |
| `evaluarPropio?: (raiz) => Resultado` | una regla que no entra en un patrón | CFG-03 |

Además, `evaluar` falla si falta cualquiera de las rutas de `archivos`. Las rutas de los demás controles existen antes y después de la limpieza, así que no los afecta.

**Patrones:**

| Control | Patrón |
|---|---|
| XSS-04 | `/\.max\s*\(\s*500\b/` |
| VAL-01 | `/\.regex\(\s*\/\^(?:\[1-9\]\\d\{0,8\}\|\\d\{1,9\})\$\//` |
| VAL-04 | `/EXTENSIONES_PERMITIDAS\.includes\s*\(/` |
| VAL-05 | `/\.length\s*>\s*TAMANO_MAX\b/` |
| AUTH-04 | `/>=\s*LIMITE_POR_CUENTA\b[\s\S]*>=\s*LIMITE_POR_IP\b/` |
| AUTH-11 | `/\bdestruirSesion\s*\(/` |
| AUTH-12 | el actual |
| AUTH-14 | `/\brequiereRol\s*\(\s*ctx\s*,\s*'admin'\s*\)/` |
| AUTH-15 | `/usuarioId\s*===\s*admin\.id/` |
| AUTH-16 | `/\bestaBloqueado\s*\([\s\S]*\bregistrarFallo\s*\(/` |
| CMD-02 | el actual |
| CMD-03 | `/HOSTS_PERMITIDOS\.includes\s*\(/` |
| CFG-04 | `/diagn[oó]stic\|debug/i`, ausente en `schema.graphql` y `src/graphql/resolvers` |
| GQL-01 | `/introspection\s*:\s*entorno\s*!==\s*['"]production['"]/` |
| GQL-02 | `/\bany\b/`, ausente |
| GQL-03 | `/\bfetch\b\|\bXMLHttpRequest\b\|\bsendBeacon\b/`, ausente |

En la tabla, `\|` es el `|` de la expresión regular, escapado por Markdown.

**AUTH-16 separado de AUTH-04.** `intentos.service.ts` puede estar perfecto y no usarse. En REST el límite y la ruta estaban en el mismo archivo; en GraphQL hay que revisar también que el login lo llame. AUTH-04, AUTH-16 y los de la tabla conservan o toman la criticidad actual: XSS-04 y AUTH-15 siguen siendo recomendados, y AUTH-16 es crítico.

**Cómo se coordina el diagnóstico con la limpieza.** Exigir ya que no exista dejaría el script en rojo hasta la limpieza. CFG-03 decide según el estado del repositorio:

| Rutas REST | Diagnóstico | CFG-03 |
|---|---|---|
| quedan | protegido y sin `process.env` | pasa, con aviso |
| quedan | desprotegido o con `process.env` | falla |
| no quedan | cualquier rastro | falla |
| cualquiera | ninguno | pasa |

1. Se mergea este cambio, con `debug.routes.ts` todavía presente: verde, con aviso.
2. La limpieza borra las rutas REST, `debug.routes.ts` y su montaje en el mismo PR: verde, sin aviso.
3. Si la limpieza olvida el archivo o el montaje, `check:security` falla y no se mergea.

Si la limpieza se parte en varios PR, `debug.routes.ts` se borra a más tardar con la última ruta REST.

Alternativas descartadas:

- Cambiar CFG-03 dentro del PR de limpieza: mezcla el control con el borrado que controla, y se puede olvidar.
- Borrar `debug.routes.ts` en este cambio: es parte de la limpieza, y el test legacy del diagnóstico sigue vivo hasta entonces.

CFG-04 pasa a cubrir GraphQL y es estricto desde el primer día. Su control anterior, que el diagnóstico no lea `process.env`, queda dentro de la tolerancia de CFG-03.

**Tests con copias temporales.** `tests/unit/check-security.test.ts` copia `src`, `docker-compose.yml` y `Dockerfile` a una carpeta de `os.tmpdir()`, aplica el cambio de cada caso, evalúa con `raiz` y borra la copia en `afterEach`.

- Una función `aplicarLimpieza(raiz)` borra los archivos y las líneas de `app.ts` que define la spec (CA-6, CA-11 y CA-12). Es tolerante a archivos ya borrados, para que el test siga pasando después de la limpieza real.
- CA-9 a CA-13 escriben en la copia la ruta REST, el `debug.routes.ts` o el montaje que necesitan, en vez de depender de los reales. Así también sobreviven a la limpieza.
- CA-7 es un `it.each` con control, archivo y reemplazo. Cada caso verifica primero que el reemplazo cambió el archivo: si no, un renombre lo dejaría sin efecto.
- CA-2 ejecuta el script con `execFile` sobre el repositorio real.

**SDL, resolvers, loaders y Zod.** No aplica: no hay operaciones ni argumentos nuevos.

## Risks / Trade-offs

- **[Riesgo] Los patrones dependen de nombres del código.** Un renombre da un falso rojo. → Es preferible a un falso verde, y el mensaje dice qué archivo y qué se espera. Gian revisa esta spec por eso.
- **[Trade-off] El script mira texto.** AUTH-14 prueba que cada archivo llama a `requiereRol`, no que lo haga cada resolver. → Lo cubren `tp4-admin.test.ts` y `tp4-panel.test.ts`.
- **[Trade-off] `\bany\b` también coincide dentro de un string.** → Hoy no hay ninguno fuera de `generado.ts`, y los mensajes están en castellano.
- **[Trade-off] GQL-03 repite CA-7 de `tp4-front.test.ts`.** → Se acepta: el test solo mira `fetch(`, y el control suma `XMLHttpRequest` y `sendBeacon`.
- **[Trade-off] Después de la limpieza, la tolerancia de CFG-03 queda sin uso.** → No afecta el resultado. Quitarla es opcional y requiere cambiar esta spec, porque CA-9 y CA-10 la cubren.
- **[Riesgo] La limpieza se mergea antes que este cambio.** → `check:security` quedaría en rojo. El orden está en tasks.md y hay que avisarlo al grupo.
