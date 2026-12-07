# Reglas del agente

## Base y tecnología

- Partir de Express del TP4 y conservar las correcciones de seguridad y el comportamiento cubierto por sus pruebas.
- Para la migración usar Apollo Server 4, GraphQL 16, TypeScript en modo estricto, Zod, DataLoader, Vitest y Playwright. El esquema SDL es la fuente de verdad de los tipos generados. Usar `import type` cuando corresponda.

## Especificación y pruebas

- Seguir el flujo **spec aprobada → test en rojo → implementación en verde → refactor si hace falta**.
- La spec incluye criterios de aceptación numerados en formato **Dado / Cuando / Entonces**, SDL y códigos de error de GraphQL cuando correspondan, diseño y tareas con su test. Cada test nombra el criterio que cubre, por ejemplo `CA-1`.
- **El agente no puede modificar un test para que pase. Si un test está mal, primero se corrige la especificación en un commit propio**.

## Resolvers y seguridad

- Validar la entrada, controlar los permisos y delegar la lógica de negocio en `services/`. Controlar también los permisos en campos sensibles. Mantener TypeScript estricto sin `any` y usar consultas SQL parametrizadas.
- El plan propone profundidad máxima de 6, hasta 10 alias por operación, batching deshabilitado, cuerpo de hasta 100 KB y hasta 50 elementos por página. Son decisiones de diseño, con implementación y verificación pendientes. Alejo define el máximo de costo en su spec.

## Trabajo en equipo

- Cada integrante trabaja en los archivos a su cargo. Coordinar los cambios a archivos compartidos con su responsable. Otro integrante revisa cada PR.
- La línea `Co-Authored-By` corresponde al agente que realmente generó contenido de ese commit.
