## 1. Spec

- [ ] 1.1 Abrir el PR de esta spec (`spec/f0b-contrato-graphql`) y conseguir la aprobación de Alejo antes de escribir tests o código.
- [ ] 1.2 Confirmar que la pieza 0.C (`base/servidor`) está en `main` y crear la rama `base/contrato` desde `main` actualizado.

## 2. Esquema SDL (CA-1 a CA-5)

- [ ] 2.1 Rojo: `tests/unit/esquema.test.ts` con CA-1 a CA-5. Commit `test: contrato graphql, esquema (rojo)`.
- [ ] 2.2 Verde: reemplazar el esquema provisorio de `src/graphql/schema.graphql` por el fragmento SDL de la spec. Commit `feat: contrato graphql, esquema (verde)`.

## 3. Valores internos de los enums (CA-6 a CA-9)

- [ ] 3.1 Rojo: `tests/resolvers/enums.test.ts` con un servidor Apollo de prueba (esquema real, `resolversEnums` y resolvers de prueba) y `executeOperation`, CA-6 a CA-9. Commit `test: contrato graphql, enums (rojo)`.
- [ ] 3.2 Verde: completar `resolversEnums` en `src/graphql/resolvers/enums.ts`. Commit `feat: contrato graphql, enums (verde)`.

## 4. Errores con extensions.code (CA-10 a CA-14)

- [ ] 4.1 Rojo: `tests/unit/errores.test.ts` con CA-10 a CA-14. Commit `test: contrato graphql, errores (rojo)`.
- [ ] 4.2 Verde: `src/graphql/errores.ts`. Commit `feat: contrato graphql, errores (verde)`.

## 5. Control de sesión y de rol (CA-15 a CA-19)

- [ ] 5.1 Rojo: `tests/unit/autorizacion.test.ts` con CA-15 a CA-19. Commit `test: contrato graphql, autorizacion (rojo)`.
- [ ] 5.2 Verde: `src/graphql/autorizacion.ts`, con el tipo `Contexto` de la pieza 0.C. Commit `feat: contrato graphql, autorizacion (verde)`.

## 6. Validación con Zod (CA-20 a CA-23)

- [ ] 6.1 Rojo: `tests/unit/validar.test.ts` con CA-20 a CA-23. Commit `test: contrato graphql, validar (rojo)`.
- [ ] 6.2 Verde: `src/graphql/validar.ts`. Commit `feat: contrato graphql, validar (verde)`.

## 7. Tipos generados (CA-24)

- [ ] 7.1 `src/graphql/modelos.ts` con los tipos de los mappers y `codegen.ts` con `contextType`, `mappers`, `enumValues`, `scalars` y `useTypeImports`.
- [ ] 7.2 Verificar CA-24 con `npm run codegen` y `npm run typecheck`, y que `git status` no muestre `src/graphql/generado.ts`. Commit `feat: contrato graphql, tipos generados (verde)`.

## 8. Refactor y cierre

- [ ] 8.1 Refactor si hace falta, con todos los tests en verde. Commit `refactor: contrato graphql`.
- [ ] 8.2 Completar en el README la fila «Esquema SDL final»: ruta del esquema y cómo se generan los tipos.
- [ ] 8.3 Correr `npm test`, `npm run test:seguridad`, `npm run check:security` y `npm run typecheck`, y anotar los resultados en el PR.
- [ ] 8.4 Abrir el PR de `base/contrato` a `main`, revisado por Alejo, y archivar el cambio de OpenSpec al mergear.
