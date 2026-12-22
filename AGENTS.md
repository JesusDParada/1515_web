# Reglas del Proyecto — 1515 Arquitectura Monorepo

## 1. Prohibición estricta de editar tests existentes
- **PROHIBIDO modificar, relajar, comentar, renombrar o eliminar** cualquier archivo o caso de prueba escrito anteriormente (`*.test.ts`, `*.spec.ts`, pruebas E2E).
- Si un test existente falla tras un cambio en el código de producción, se debe **corregir el código de producción** para volver a pasar el test.
- Solo si el usuario solicita o aprueba explícitamente un cambio de requerimiento de negocio que invalide un test previo, se podrá consultar con el usuario antes de tocarlo.
- Para cada nueva funcionalidad o caso borde, crear **archivos de test nuevos** dedicados a esa funcionalidad sin alterar los tests anteriores.

## 2. Metodología TDD
- Seguir estrictamente el ciclo **Rojo → Verde → Refactor**:
  1. Escribir el test primero y confirmar que falla (`npm test`).
  2. Escribir la implementación mínima necesaria para pasar el test.
  3. Refactorizar manteniendo todos los tests en verde y sin tocar tests previos.

## 3. Estilo de código (Clean Code)
- Seguir los principios de `/clean-code` (`C:\Users\Machine\.agents\skills\clean-code\SKILL.md`):
  - Funciones cortas (< 20 líneas), con una sola responsabilidad y un solo nivel de abstracción.
  - Nombres expresivos que revelen intención (evitar nombres genéricos como `Manager`, `Data`, `Info`, `check`).
  - Clases pequeñas e inmutables (`readonly` / `Object.freeze`) cuando aplique.
  - Sin `any` y evitando pasar o devolver `null` (preferir `undefined` para opcionales o excepciones tipadas de dominio).
  - Evitar comentarios redundantes; expresar la intención directamente en el código.
