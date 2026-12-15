# Design

## Context

`crearServidorApollo()` no limita los alias. Se probó a mano con Apollo 4.13 y un esquema con `login`:

| Configuración | 100 `login` con alias | HTTP | `extensions.code` | `login` ejecutados |
|---|---|---|---|---|
| sin límite | se ejecuta hasta el primer error | 200 | `UNAUTHENTICATED` | 1 (con contraseñas incorrectas) |
| regla en `validationRules` | se rechaza | 400 | `GRAPHQL_VALIDATION_FAILED` | 0 |
| plugin en `didResolveOperation` | se rechaza | 500 | `TOO_MANY_REQUESTS` | 0 |
| plugin con `extensions.http.status: 400` | se rechaza | 400 | `TOO_MANY_REQUESTS` | 0 |

- La primera fila no muestra los 100 `login` porque `login: Usuario!` no admite nulo: los campos de una mutación se ejecutan en serie, y el primer error anula `data` y corta el resto. El abuso sí se ve en las consultas, que no se cortan: `query { p1: productos { id } … p100: productos { id } }` ejecuta los 100 resolvers. El tope no depende de ese detalle del SDL.
- Apollo envuelve cada error de validación en `ValidationError`, que fija `code` **después** de copiar las `extensions` del error original. El código propio se pierde y `f3-errores` lo convierte en «La operación no es válida para el esquema.».
- Un `GraphQLError` lanzado desde `didResolveOperation` llega tal cual al cliente. Apollo usa `extensions.http` para el estado HTTP y lo quita antes de responder.

Un prototipo del plan de abajo pasó CA-1 a CA-8 y CA-12 con el mismo Apollo. Ver proposal.md (Why) para la motivación.

## Goals / Non-Goals

**Goals:**

- Un tope de 10 alias por operación, con `TOO_MANY_REQUESTS` y un mensaje propio.
- Que ninguna parte de la operación se ejecute si se pasa del tope.
- Un conteo que no se pueda esquivar con fragmentos.

**Non-Goals:**

- Contar cada `login` como un intento: es de Gian (`f2-sesion`, CA-7) y vive en `services/intentos.service.ts`.
- La profundidad (falla 27) y el costo (falla 28). El costo también penaliza campos repetidos, pero con otra métrica.
- Limitar los campos repetidos **sin** alias: graphql-js los fusiona y los ejecuta una sola vez, así que no multiplican el trabajo.
- Varias operaciones en una petición: es batching (falla 29).

## Decisions

**Plugin en `didResolveOperation`, no regla de validación.** El plan del grupo hablaba de una regla de validación. Se cambia por lo que mostró la prueba:

- Con una regla, el código pasa a ser `GRAPHQL_VALIDATION_FAILED` y el mensaje, el genérico de `f3-errores`. El cliente no sabría que el problema son los alias.
- `didResolveOperation` corre después de la validación y antes de ejecutar. Para entonces Apollo ya eligió la operación según `operationName` (CA-8) y ya rechazó los fragmentos cíclicos (regla `NoFragmentCycles`). Por eso el conteo recursivo no puede entrar en un bucle.
- `f3-errores` (CA-2) ya prevé un `TOO_MANY_REQUESTS` sin `path` que se produce antes de ejecutar y lo deja pasar con su mensaje.

Alternativa descartada: una regla de validación más un mensaje fijo nuevo en la tabla de `f3-errores`. Exige cambiar otra spec, y el código seguiría sin coincidir con el de la consigna para límites («Se superó el límite de intentos o de costo»).

**`TOO_MANY_REQUESTS` con HTTP 400.** El código es el que la consigna asigna a los límites y el que usa Gian para los intentos, así el front trata igual los dos casos. El estado HTTP es 400 y no 429 porque repetir la misma operación más tarde nunca va a funcionar: el problema está en la forma del documento, no en la frecuencia. Sin `extensions.http`, Apollo respondería 500. El cliente de Naza (`f4-cliente`) muestra `errors[0].message` también cuando la respuesta no es 200.

**Función pura `contarAlias(operacion, fragmentos)`.** Vive en `seguridad.ts`. Recibe un `OperationDefinitionNode` y un mapa de nombre a `FragmentDefinitionNode`, y recorre la selección:

- campo con `alias`: suma 1;
- campo con subselección: suma lo de adentro (CA-5, CA-11);
- fragmento inline: suma lo de adentro (CA-4);
- uso de un fragmento con nombre: suma los alias del fragmento **cada vez que se usa** (CA-3, CA-12).

Contar cada uso puede sobrestimar, porque dos usos iguales en el mismo nivel se fusionan al ejecutar. Se acepta: es más simple, nunca subestima, y el front no repite fragmentos. Es la pieza con test unitario (CA-10 a CA-12).

**Plugin `pluginLimiteAlias`.** Es un `ApolloServerPlugin<Contexto>` con `requestDidStart` → `didResolveOperation({ operation, document })`. Arma el mapa de fragmentos a partir de `document.definitions`, llama a `contarAlias` y, si el resultado supera `LIMITE_ALIAS` (constante exportada, 10), lanza un `GraphQLError` con el mensaje «La operación tiene demasiados alias.» y `extensions: { code: CODIGOS.DEMASIADOS_INTENTOS, http: { status: 400 } }`.

- No usa `demasiadosIntentos()` de `errores.ts` porque ese constructor no acepta `http`, y `errores.ts` está congelado. Usa `CODIGOS` de ese archivo para no repetir el texto del código.
- Se registra en `crearServidorApollo()`, así lo prueban tanto `ejecutar()` como `agenteGraphQL()`.

**Tests.**

- `tests/unit/contar-alias.test.ts` cubre CA-10 a CA-12 con `parse()` de graphql-js, sin servidor.
- `tests/seguridad/falla-26-alias.test.ts` cubre CA-1 a CA-9:
  - CA-1 por HTTP con `agenteGraphQL()`, con `vi.spyOn` sobre `autenticar` de `usuarios.service.ts` para verificar que no se llama.
  - CA-8 con `agente.http.post('/graphql')`, porque necesita `operationName` y `consultar()` no lo manda.
  - El resto con `ejecutar()`.
- Los rechazos ocurren antes de ejecutar, así que CA-1 a CA-5 no dependen de que estén implementados `login` ni `producto`. CA-7 solo verifica que no aparezca `TOO_MANY_REQUESTS`, así que tampoco depende de los resolvers de Kloster.

**Validaciones con Zod.** No aplica: no hay argumentos nuevos.

## Risks / Trade-offs

- **[Riesgo] Una pantalla futura necesita más de 10 alias.** → Hoy la que más usa es la barra, con 2. Si hiciera falta, se sube `LIMITE_ALIAS` con un cambio de spec.
- **[Trade-off] Contar cada uso de un fragmento puede rechazar una operación que en realidad ejecuta menos campos.** → Es conservador a propósito. Un atacante no gana nada repitiendo fragmentos, y el front no lo hace.
- **[Riesgo] Diez `login` siguen entrando en una operación.** → Es el motivo de la coordinación con Gian: su contador bloquea a partir del sexto intento fallido (`f2-sesion`, CA-7). Este tope acota el trabajo por petición y el contador acota los intentos.
- **[Dependencia] Apollo podría cambiar cómo trata `extensions.http` en un plugin.** → CA-1 verifica el HTTP 400 y lo detectaría.
