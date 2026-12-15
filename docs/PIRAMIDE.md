# La pirámide de poteto

Forma de trabajar basada en la charla *All Code Is Slop (Except Mine)* de Lauren Tan (poteto).

## La idea

Un agente (o una persona) se equivoca. Corregirlo en el chat o en un archivo de reglas funciona a veces. Hacer que el error **no se pueda escribir** funciona siempre.

Cada vez que corregimos algo, la pregunta es: **¿cómo convierto esta corrección en un chequeo determinista?**

## Las capas, de la más confiable a la menos

```
            ▲  menos confiable
           ┌─────────────┐
           │  Prosa      │  reglas escritas, skills, AGENTS.md
          ┌┴─────────────┴┐
          │ Análisis      │  tipos, linters, compilador, tests, CI
          │ estático      │
         ┌┴───────────────┴┐
         │  El código      │  arquitectura y APIs que hacen
         │  mismo          │  imposible el error
         └─────────────────┘
            ▼  más confiable
```

1. **El código mismo**: diseñar tipos y APIs para que el error no se pueda expresar. Ejemplo: `requireFeature('export_pdf')` acepta solo nombres de funcionalidades que existen como tipo.
2. **Análisis estático**: TypeScript estricto, ESLint, tests y CI. Si una regla se puede verificar con una máquina, va aquí.
3. **Prosa**: skills, documentos y agentes especializados. Solo para lo que no se puede automatizar, como criterio, gusto o contexto del negocio.

Se invierte el esfuerzo de abajo hacia arriba.

## Cómo lo aplicamos

- **Reglas como linter**, por ejemplo:
  - Prohibido cualquier comentario en el código.
  - Máximo 3 `useState` por componente o hook en frontend (`local/max-use-state`: si hay más de 3 estados, usar `useReducer` o dividir la responsabilidad).
  - Reducers siempre en su archivo dedicado `*.reducer.ts` (`local/reducer-in-dedicated-file`).
  - Prohibido pasar objetos literales sin memoizar (`value={{ ... }}`) a un Context, `useEffect` sin arreglo de dependencias y render condicional con `&&` en JSX (`no-restricted-syntax`).
  - Cero controles HTML interactivos crudos en `features/` y `app/` (`local/no-raw-controls`: obliga a pasar por `src/components/` — `Input`, `DateField`, `Select`, `SearchInput`, `Textarea`, `Button`, `IconButton`, `Chip`, `UnstyledButton` — permitiendo solo `<input type="hidden|file">` y `<a target="_blank"|download>`).
  - Un módulo no importa los internos de otro.
  - Los services no importan Prisma ni Express.
  - Prohibido `any`, promesas sin `await` (`no-floating-promises`) y `switch` incompletos (`switch-exhaustiveness-check`) tanto en backend como en frontend.
  - `setTimeout`/`setInterval` solo en ubicaciones permitidas (en serverless un timer puede morir al terminar la respuesta).
  - Formato con Prettier.
- **Revisores** (`.claude/agents/`), ambos solo de lectura; el usuario aprueba cada recomendación:
  1. `code-reviewer` revisa con criterio: SOLID, responsabilidad única, reglas del dominio. Marca los hallazgos que se repiten.
  2. `poteto-reviewer` toma esos hallazgos repetidos y las correcciones frecuentes, y propone convertirlos en chequeos deterministas.
- **Tests con intención**: un agente de pruebas escribe tests de comportamiento (services, permisos por membresía, contratos de la API), no tests para inflar cobertura.
- **Verificación (CI diferido):** `typecheck`, `lint`, `format:check` y `test` deben pasar en local antes de integrar (se moverá a GitHub Actions cuando se habilite CI).
- **Skills** especializadas por área encima de todo lo anterior.

## Confianza progresiva

Al inicio se revisa todo a mano. Conforme las capas de abajo atrapen más errores, se da más autonomía a los agentes.

## Fuentes

- [All Code Is Slop: la pirámide de poteto](https://www.webreactiva.com/blog/all-code-is-slop-poteto)
- [Trust First, Then Parallel](https://redreamality.com/blog/lauren-tan-poteto-trust-before-parallel/)
