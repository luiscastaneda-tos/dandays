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

- **Reglas como linter, tipos y tests de invariantes**, por ejemplo:
  - Prohibido cualquier comentario en el código (`local/no-comments`, `noInlineConfig: true`).
  - **Backend (`backend/eslint.config.mjs`):** un módulo no importa internos de otro (`local/module-boundaries`); Prisma, `@prisma/*`, `src/generated/`, `src/infra/`, `@supabase/supabase-js` y `stripe` quedan aislados a infraestructura/repositorios en todos los archivos de `src/modules/**` y `src/shared/**`; services, presenters y types no importan Express ni `*.schemas.ts`; `setTimeout`/`setInterval` solo en `src/shared/time/**` (manteniendo el resto de restricciones activas).
  - **Tests de invariantes en backend:** `prisma-rls.test.ts` verifica offline que toda tabla en `schema.prisma` tenga `ENABLE ROW LEVEL SECURITY`, ninguna migración contenga `CREATE POLICY` ni `DISABLE ROW LEVEL SECURITY`, y ningún `migration.sql` lleve BOM UTF-8 (`\uFEFF`, que rompe Postgres); `openapi-sync.test.ts` verifica que `backend/openapi.json` coincida exactamente con `openApiDocument` generado en memoria.
  - **Frontend (`frontend/eslint.config.mjs`):** máximo 3 `useState` por componente o hook (`local/max-use-state`); reducers en `*.reducer.ts` (`local/reducer-in-dedicated-file`); cero controles HTML interactivos crudos fuera de `src/components/` (`local/no-raw-controls`); `src/components/` protegido por allowlist (`hooks/useDismissibleLayer` y `lib/initials`); fronteras de SDK (`openapi-fetch` solo en `src/lib/api/`, `@supabase/*` solo en `src/lib/supabase/`, cliente browser solo en `src/lib/supabase/` y `AuthStateListener`); `import 'server-only'` en clientes de servidor y queries; códigos de error tipados desde OpenAPI (`ApiErrorCode` en `lib/api/errors.ts`); sin `value={{ ... }}` sin memoizar en contextos, `useEffect` sin dependencias ni `&&` condicional en JSX (`no-restricted-syntax`); `@typescript-eslint/no-unused-vars` y `no-unused-expressions` como error.
  - Prohibido `any`, promesas sin `await` (`no-floating-promises`) y `switch` incompletos (`switch-exhaustiveness-check`) tanto en backend como en frontend.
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
