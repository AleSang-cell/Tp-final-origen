# Sesión de especificación: Gian

| Dato | Valor |
| --- | --- |
| Integrante | Gian (Gianfranco Tarulli) |
| Tipo | Especificación (SDD con OpenSpec) |
| Agente | Claude (Claude Opus 5.5), en claude.ai con herramientas de Claude Code |
| Sesión | https://claude.ai/code/session_0191yDLpAU5FpnSorTBdU7FR |
| Fechas | Del 6 al 12 de diciembre de 2026 |
| Specs que salen de esta sesión | `f0b-contrato-graphql` (commit `6041d4a`, PR #4) y la corrección del CA-7 de `f2-sesion` (commit `deac508`, PR #17) |

## Cómo se armó esta exportación

Es un extracto de la conversación real con el agente. La armó el mismo agente a pedido de Gian, leyendo los turnos guardados de la sesión.

- Los mensajes de Gian y las respuestas del agente van **textuales**.
- Las llamadas a herramientas del agente (leer el repo, escribir archivos, armar zips) se resumen entre corchetes, porque ocupaban miles de líneas.
- Las salidas largas de consola que pegó Gian se recortan, y se marcan con `[…]`.
- Los archivos completos de la spec no se repiten: están en `openspec/changes/f0b-contrato-graphql/` y en `openspec/changes/f2-sesion/`.
- Los mensajes que eran solo una captura de pantalla se marcan como `[captura de pantalla]`.
- La conversación sigue después con la implementación de la Fase 2 (TDD). Esa parte no entra acá, salvo la corrección de la spec de sesión.

**Restricción que Gian le puso al agente desde el principio:** no ejecutar comandos en el repo. El agente solo clona el repo en su entorno para leerlo. Los comandos de git, npm y OpenSpec los corre Gian, y el agente se los pasa para copiar y pegar.

---

## Parte 1 · Spec de la pieza 0.B (contrato GraphQL)

### Gian · 6/12

> Buenaas. Empecemos con mi parte.
> Te mando link del repo: https://github.com/AleSang-cell/Tp-final-origen.git
>
> Recordatorio: No ejecutar comandos, a no ser que la consigna lo pida en cierto caso

### Agente

*[Lee la memoria del proyecto y clona el repo para leerlo. Revisa la rama `base/documentos` de Naza (AGENTS.md, `openspec/config.yaml`, plantilla de PR, skills de OpenSpec), los tipos y services del TP4 (`src/tipos.ts`, `catalogo.service`, `pedidos.service`, `usuarios.service`, `reportes.service`, `middleware/sesion.ts`, `validacion.ts`) y las llamadas a la API del panel (`admin.js`). Escribe `proposal.md`, `specs/contrato-graphql/spec.md` (24 criterios, CA-1 a CA-24), `design.md` y `tasks.md`, y los entrega en `f0b-contrato-graphql.zip`.]*

Te dejé la spec de la pieza 0.B en `f0b-contrato-graphql.zip`. No ejecuté ningún comando: los pasos para subirla van abajo y los corrés vos.

**Cómo está el repo:** la 0.D de Naza está subida en `base/documentos` pero no mergeada, y ahí vive `openspec/`. La 0.A de Alejo todavía no está subida. Sin 0.A no hay Vitest ni `graphql`, así que hoy no se puede hacer el ciclo rojo/verde de tu pieza. Lo que sí se puede hacer es la spec, que el SDD exige aprobada antes de escribir código.

**Qué tiene la spec:**
- **El esquema completo** de la consigna, más el argumento `limite` en `productos` y `pedidos`, y las 5 operaciones del panel (ABM de productos, `cambiarContrasena` y `resumenVentas`). Al aprobar la spec el grupo aprueba también el esquema, que es lo que más va a frenar a Kloster y a Naza.
- **24 criterios (CA-1 a CA-24)** en formato Dado / Cuando / Entonces, con el archivo de test de cada uno: esquema, enums con valores internos, errores con `extensions.code`, `requiereSesion` y `requiereRol`, `validar` con Zod y codegen.
- **Un cambio en cómo se reparte el contexto:** vos creás `contexto.ts` solo con la interfaz, porque codegen y `autorizacion.ts` la necesitan. Kloster agrega después los loaders y la función que arma el contexto en cada petición. Avisale.

**Para subirla (PowerShell),** una vez que el PR de Naza esté en `main`. Si todavía no está, Kloster es su revisor.

```powershell
git checkout main
git pull
git checkout -b spec/f0b-contrato-graphql
openspec new change f0b-contrato-graphql
Expand-Archive -Path "$HOME\Downloads\f0b-contrato-graphql.zip" -DestinationPath . -Force
openspec validate f0b-contrato-graphql
git add openspec/changes/f0b-contrato-graphql
git commit -m "spec: contrato graphql" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`nClaude-Session: https://claude.ai/code/session_0191yDLpAU5FpnSorTBdU7FR"
git push -u origin spec/f0b-contrato-graphql
```

`openspec validate` es el control de formato: si se queja de algo, pasame la salida. Después abrís el PR a `main` y lo revisa Alejo.

**Para charlar con el grupo:**
- **Las operaciones del panel no están en la consigna.** Conviene confirmarlas con el profe. Si las rechaza, se sacan del esquema antes de que las implementes.
- **El diseño asume Zod 4** para tener los mensajes en castellano. Si Alejo instala Zod 3 se ajusta, pero conviene que lo sepa.

Cuando estén la aprobación y la 0.A en `main`, sigo con la implementación: tests en rojo y después código, por grupo de criterios. Mientras tanto puedo ir armando las specs de tu Fase 2 (catálogo, sesión, reseñas y admin), que no dependen de nadie.

### Gian

> Para, no entendí bien. Que puedo hacer ahora y que no?

### Agente

Tenés razón, lo expliqué enredado. Va más simple.

**Lo que podés hacer ahora:**
1. **Leer la spec que te mandé**, sobre todo el esquema en `specs/contrato-graphql/spec.md`. Es lo único que hay que revisar a fondo, porque después todos trabajan sobre eso.
2. **Mandarle al grupo una pregunta concreta:** si están de acuerdo con agregar al esquema las 5 operaciones del panel que no trae la consigna (crear, editar y borrar productos, cambiar contraseña y el resumen de ventas). Si quieren, se lo consultan al profe por mail.
3. **Destrabar a los otros dos:**
   - a **Kloster**, que revise y mergee el PR de Naza (`base/documentos`);
   - a **Alejo**, que suba la 0.A (dependencias y Vitest).

**Lo que todavía no podés hacer:**
1. **Subir la spec al repo.** La carpeta `openspec/` llega recién cuando se mergea lo de Naza. Hasta entonces, los comandos que te pasé no te van a funcionar.
2. **Escribir los tests y el código de tu pieza.** Hacen falta dos cosas: la spec aprobada por Alejo (así lo pide el SDD) y la 0.A en `main`, porque sin Vitest ni `graphql` no se puede correr el test en rojo.
3. **Arrancar tu Fase 2** (catálogo, sesión, etc.). Primero tiene que estar mergeada tu 0.B y después la 0.C de Kloster.

**El orden de lo que viene:**
1. Se mergea lo de Naza.
2. Subís la spec con los comandos que te pasé y abrís el PR.
3. Alejo la aprueba.
4. Alejo mergea la 0.A.
5. Yo te paso los tests y el código de la 0.B, en orden rojo y después verde.

Mientras esperás eso, puedo ir escribiendo las specs de tu Fase 2, que no dependen de nadie. ¿Arranco con esas?

### Gian · 10/12

> Buenaas. Actualizacion: https://github.com/AleSang-cell/Tp-final-origen.git

### Agente

*[Vuelve a leer el repo: ramas, PRs abiertos y la rama `base/servidor` de Kloster (pieza 0.C), que ya trae `contexto.ts`, el índice de resolvers, un `enums.ts` vacío y un esquema provisorio. Edita `proposal.md`, `design.md` y `tasks.md` para que la 0.B use lo que ya hizo la 0.C en vez de crearlo de nuevo, agrega `.openspec.yaml` y vuelve a armar el zip.]*

Kloster ya tiene lista la 0.C, y eso cambia un par de cosas de mi spec: el contexto y el esqueleto de `enums.ts` ya los armó él. La ajusto para que encaje con su rama.

Te mandé la spec de la 0.B actualizada (`f0b-contrato-graphql.zip`). No ejecuté nada en el repo: solo lo bajé para leerlo.

**Cómo está el repo:**
- En `main` ya están la 0.D (Naza, OpenSpec) y la 0.A (Alejo). La 0.A trae Vitest, Apollo 4, Zod 4 y codegen.
- La 0.C de Kloster está terminada en `base/servidor`, pero falta mergearla. Como no tenía tu esquema, puso uno provisorio y un `enums.ts` vacío, con la nota de que lo tuyo los reemplaza.
- **Tu spec todavía no está subida.** Hoy es lo único que frena la Fase 0.

**Qué cambié en la spec:** saqué el `contexto.ts`, porque Kloster ya lo hizo, y ahora tus enums completan el `resolversEnums` que él dejó vacío. El orden de merge pasa a ser primero la 0.C y después la tuya; así no crean los mismos archivos dos veces. El zip ya trae el `.openspec.yaml`, así que no hace falta correr `openspec new change`.

**Lo que podés hacer hoy, en este orden:**

1. **Revisar el PR de Kloster (`base/servidor`).** Por el ciclo de revisión te toca a vos. Está prolijo. El único detalle es que tocó `reportes.service.ts`, que es tuyo: cambió `HAVING` por `WHERE`, que da el mismo resultado. Si no abrió el PR todavía, pedile que lo abra.
2. **Subir tu spec.** No depende de la 0.C, porque son solo archivos de `openspec/`. *[Siguen los mismos comandos de antes, sin `openspec new change`.]*
3. **Abrir el PR a `main` y pedirle a Alejo que lo apruebe hoy.** Si `openspec validate` se queja, pasame la salida.

**Lo que viene después:** cuando estén mergeadas la 0.C y tu spec, te paso los tests en rojo y el código en verde de la 0.B, grupo por grupo.

**Ojo con los tiempos:** según el plan, tu catálogo tenía que estar mergeado ayer, y Naza lo necesita para el menú. Para recuperar, conviene que mientras Alejo revisa yo escriba las specs de tu Fase 2 (catálogo, sesión, reseñas y admin), así las subís mañana junto con la 0.B. ¿Las arranco?

*[Turnos 8 a 17, resumidos: Gian instala las dependencias, OpenSpec (`openspec --version` → 2.3.0) y prueba el PR #3 de Kloster en su máquina (`npm test`: 7 archivos, 38 tests en verde). El agente le explica cómo aprobarlo y mergearlo, y después le pasa el paso 3: crear la rama de la spec, descomprimir el zip y correr `openspec validate`.]*

### Gian

> No entiendo el paso 3

### Agente

Te explico qué hace cada línea y por qué.

**Para qué sirve el paso 3:** el zip que te mandé tiene la spec de tu pieza, es decir los documentos que describen qué vas a programar. Hay que meterla en el repo para que Alejo la lea y la apruebe. Se hace en una rama nueva, como siempre, y después un PR.

**1. Bajar el zip.** Acá en el chat, en la tarjeta del archivo `f0b-contrato-graphql.zip`, hacé clic y descargalo. Va a quedar en tu carpeta **Descargas**. Bajá el **último** que te mandé (el de hoy), no el del domingo.

**2. Crear tu rama.** Parado en la carpeta del repo y en `main`:
```powershell
git checkout -b spec/f0b-contrato-graphql
```
Crea una rama nueva llamada `spec/f0b-contrato-graphql` y te pasa a ella. Igual que hacías con `bloque-3-panel-admin` en el TP4.

**3. Descomprimir el zip dentro del repo.**
```powershell
Expand-Archive -Path "$HOME\Downloads\f0b-contrato-graphql.zip" -DestinationPath . -Force
```
Es lo mismo que hacer clic derecho → "Extraer todo", pero eligiendo como destino la carpeta del repo (el `.` significa "acá"). Te deja los archivos en `openspec/changes/f0b-contrato-graphql/`. Si querés, mirá en VS Code que aparezca esa carpeta con 4 archivos `.md` adentro.

**4. Chequear que el formato esté bien.**
```powershell
openspec validate f0b-contrato-graphql
```
OpenSpec revisa que los documentos tengan la estructura que espera. No cambia nada, solo te dice "OK" o "hay un error en tal lado".

Hacé esas tres líneas (2, 3 y 4) y pasame lo que responde la última. Después te paso el commit y el push.

### Gian

> El nombre de la rama es diferente a las demas. Esto a que se debe?

### Agente

Buena pregunta. Se debe a que esta rama lleva **solo la spec**, no código.

- **Las `base/...`** (`base/documentos`, `base/herramientas`, `base/servidor`) son las piezas de la Fase 0, y traen código o archivos del proyecto. Tu código también va a ir en una rama así: **`base/contrato`**.
- **`spec/...`** es un PR previo, solo con los documentos de la spec, para que Alejo lo apruebe **antes** de que escribas el código. Así lo pide la consigna (página 11): *"el grupo la revisa y la aprueba en un PR antes de implementar"*. Esto vale puntos en la rúbrica de agentes (SDD, 30 puntos).

O sea que vas a tener dos ramas y dos PR:
1. `spec/f0b-contrato-graphql` → la spec (hoy).
2. `base/contrato` → los tests y el código (cuando Alejo apruebe).

**Kloster lo hizo distinto:** puso la spec como primer commit dentro de la misma rama del código (`base/servidor`). Se puede, pero la spec y el código se terminan aprobando juntos, en el mismo momento. Con el PR separado queda más claro que la spec se aprobó primero.

Si preferís hacerlo igual que Kloster para que quede todo parejo, cambiá el nombre a `base/contrato` en el paso 2 y metés todo en un solo PR. Yo recomiendo el PR separado: cumple la consigna al pie de la letra y te deja avanzar mientras Alejo revisa.

### Gian

> Perfecto, ahora si entendí. Hago la spec en una rama a parte

### Agente

Dale. Primero asegurate de haber hecho el **2c** (aprobar y mergear el PR #3) y el **2d** (volver a `main` con `git pull`). *[Repite los tres comandos del paso 3.]* Pasame lo que responde el `validate` y seguimos con el commit.

### Gian

> [captura de pantalla: `openspec validate f0b-contrato-graphql` con avisos (WARNING)]

### Agente

*[Corrige la spec: los escenarios pasan a usar `**GIVEN** Dado / **WHEN** Cuando / **THEN** Entonces`, que es el formato que reconoce OpenSpec, y las dos tablas que hacían pasar de 500 caracteres a los requisitos de enums y de errores se mueven a `design.md`. Vuelve a armar el zip.]*

Ya está corregida: te mandé de nuevo el `f0b-contrato-graphql.zip`. Seguís en la rama `spec/f0b-contrato-graphql`, así que solo hay que reemplazar los archivos:

1. **Borrá el zip viejo de Descargas.** Si no, Windows guarda el nuevo como `f0b-contrato-graphql (1).zip` y el comando agarraría el viejo.
2. **Bajá el nuevo** desde la tarjeta del chat.
3. **Corré esto:**

```powershell
Expand-Archive -Path "$HOME\Downloads\f0b-contrato-graphql.zip" -DestinationPath . -Force
openspec validate f0b-contrato-graphql
```

El `-Force` pisa los archivos que ya estaban. Tendría que decir **«Change 'f0b-contrato-graphql' is valid»** sin ningún WARNING. Pasame lo que salga y vamos al commit.

### Gian

> ```
> Expand-Archive -Path "$HOME\Downloads\f0b-contrato-graphql.zip" -DestinationPath . -Force
> >> openspec validate f0b-contrato-graphql
> Change 'f0b-contrato-graphql' is valid
> ```
>
> Perfetco

### Agente

Limpio, sin ningún aviso. Ahora el commit y el push:

```powershell
git status
```

Fijate que en rojo aparezca **solo** `openspec/changes/f0b-contrato-graphql/`. Si aparece algo más, avisame antes de seguir. Si está bien:

```powershell
git add openspec/changes/f0b-contrato-graphql
git commit -m "spec: contrato graphql" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`nClaude-Session: https://claude.ai/code/session_0191yDLpAU5FpnSorTBdU7FR"
git push -u origin spec/f0b-contrato-graphql
```

El segundo `-m` es la marca de que la spec la generó el agente (es uno de los entregables). El `` `n `` del medio es un salto de línea en PowerShell: copialo tal cual.

*[Sigue con los datos para abrir el PR: base `main`, título, descripción, checklist y Alejo como reviewer.]*

### Gian

> [captura de pantalla: formulario del PR]

### Agente

Ojo, ahí hay un error. Antes de crear el PR, cambiá el destino.

El PR está apuntando a **tu repo del TP4** (`Gianfraa/cafeteria-origen`, rama `master`). Pasa porque el repo del TP final es un fork del tuyo y GitHub propone el original por defecto. Si lo creás así, el PR va a parar al repo equivocado.

**Cómo corregirlo:**
1. Hacé clic en **base repository: Gianfraa/cafeteria-origen** y elegí **AleSang-cell/Tp-final-origen**.
2. Fijate que **base** quede en **main**.
3. El lado derecho ya está bien: `AleSang-cell/Tp-final-origen`, compare `spec/f0b-contrato-graphql`.

### Gian

> *[Pega la descripción del PR: la línea `Claude-Session` arriba de todo y, en la checklist, tildados «Spec aprobada», «Commits de test en rojo e implementación en verde» y «Se registraron las comprobaciones», con la sección de comprobaciones vacía.]*
>
> Asi está bien?

### Agente

Casi. Hay que corregir unas cosas, porque así marcado parece que el PR tiene tests y que la spec ya está aprobada, y ninguna de las dos es cierta todavía:

- **La línea `Claude-Session` de arriba de todo:** borrala. GitHub la copió del commit, y ahí ya queda registrada.
- **«Spec aprobada»:** no puede ir tildada, porque la aprobación es justamente este PR.
- **«Commits de test en rojo...»:** no va tildada; este PR no tiene tests.
- **«Se tocaron archivos del responsable»:** esa sí va tildada, porque solo agregaste tu carpeta de `openspec/`.
- **«Comprobaciones»:** está tildada pero la sección de abajo quedó vacía.

*[Le pasa la descripción corregida, con «no aplica: PR solo de spec» en los ítems de tests y la comprobación `openspec validate f0b-contrato-graphql → valid`.]*

### Gian

> [captura de pantalla: PR listo para crear]

### Agente

Está perfecto. El destino ya es el correcto (`base: main`, dentro del mismo repo), el reviewer es AleSang-cell (Alejo) y la descripción está bien.

Dale a **Create pull request** y avisá en el grupo. *[Le sugiere un mensaje para el grupo, con la pregunta sobre las 5 operaciones extra del panel.]*

---

## Parte 2 · Corrección de la spec de sesión (CA-7, falla 26)

La spec `f2-sesion` la escribió el agente en esta misma sesión y se aprobó en el PR #12. Uno de sus criterios era imposible de cumplir. El agente lo detectó el 12/12, al diseñar el test en rojo y antes de escribir código.

**CA-7 original (aprobado en #12):** en una operación con 6 `login` con alias, los 5 primeros reciben `UNAUTHENTICATED` y el sexto `TOO_MANY_REQUESTS`.

**Por qué era imposible:** GraphQL ejecuta los campos de una mutación en orden. Como `login` devuelve `Usuario!` (no nulo), el primer error corta la operación y los alias siguientes nunca se ejecutan.

### Agente

*[Reescribe el CA-7 en `specs/sesion/spec.md` y la decisión correspondiente en `design.md`, y ajusta `tasks.md`. Lo entrega en la carpeta `0-spec` del zip, para un commit propio antes del test, como pide AGENTS.md.]*

El CA-7 nuevo queda así:

> **CA-7 con alias, cada login ejecutado cuenta**
> - **GIVEN** Dado 5 operaciones, cada una con 2 `login` con alias contra `valentina` y contraseñas equivocadas
> - **WHEN** Cuando se ejecutan una después de la otra y después se hace un `login` más
> - **THEN** Entonces cada operación devuelve un solo error `UNAUTHENTICATED` (GraphQL corta la mutación en el primer error de un campo no nulo, así que el segundo alias no se ejecuta), y el `login` siguiente recibe `TOO_MANY_REQUESTS` porque se contaron 5 intentos fallidos

Tiene un paso más que el catálogo, el **0 · spec**: es la corrección del CA-7 que te expliqué antes. Va en su propio commit, antes del test, como pide AGENTS.md. También sirve para tu USO-DE-IA.md: el agente escribió un criterio imposible y se detectó al diseñar el test.

```powershell
Copy-Item "$z\0-spec\openspec\changes\f2-sesion\specs\sesion\spec.md" openspec\changes\f2-sesion\specs\sesion\ -Force
Copy-Item "$z\0-spec\openspec\changes\f2-sesion\design.md" openspec\changes\f2-sesion\ -Force
Copy-Item "$z\0-spec\openspec\changes\f2-sesion\tasks.md" openspec\changes\f2-sesion\ -Force
openspec validate f2-sesion
git add openspec/changes/f2-sesion
git commit -m "spec: f2-sesion, corrige CA-7 (con alias la mutacion se corta en el primer error)" -m $t
```

El `validate` tiene que decir **valid**.

### Gian

> ```
> openspec validate f2-sesion
> Change 'f2-sesion' is valid
> ```

*[Después Gian hace el commit de la spec, el test en rojo y el código en verde. El test CA-7 de `tests/seguridad/tp4-sesion.test.ts` pasa en verde. La entrada 1 de Gian en USO-DE-IA.md registra este error del agente.]*

---

## Resumen: qué estaba mal y cómo se corrigió

| Qué devolvió el agente | Problema | Cómo se detectó | Corrección |
| --- | --- | --- | --- |
| Spec 0.B con `contexto.ts` creado por la 0.B | La 0.C de Kloster ya lo tenía: las dos ramas iban a crear el mismo archivo y chocar. | Al releer el repo el 10/12, con la rama `base/servidor` subida. | La spec usa el `Contexto` y el `resolversEnums` de la 0.C, y el orden de merge pasa a ser primero la 0.C. |
| Escenarios con «Dado / Cuando / Entonces» y tablas dentro de los requisitos | `openspec validate` dio avisos: no reconocía los escenarios y dos requisitos pasaban de 500 caracteres. | Salida de `openspec validate` en la máquina de Gian. | Escenarios con `**GIVEN** Dado`, `**WHEN** Cuando` y `**THEN** Entonces`, y tablas movidas a `design.md`. Después, `valid` sin avisos. |
| CA-7 de `f2-sesion`: 6 logins con alias, 5 `UNAUTHENTICATED` y el sexto `TOO_MANY_REQUESTS` | Imposible: la mutación se corta en el primer error de un campo no nulo. | El agente lo vio al diseñar el test en rojo, antes de escribir código. | Commit propio que corrige la spec (`deac508`) y después rojo y verde. Falla 26. |

Los errores al abrir el PR (destino en el repo del TP4 y checklist mal tildada) los marcó el agente al revisar las capturas, antes de crear el PR.
