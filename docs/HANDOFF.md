# Handoff — Dandays (DANDAYS2)

Para continuar en una conversación nueva. Leer completo antes de actuar.

## 1. Qué es

Dandays es una app de recuerdos (tipo Drive social). Hay carpetas ("ramas") y recuerdos con fotos, audios y videos. También hay personas (con o sin cuenta, incluso mascotas), etiquetas, permisos heredados, invitaciones y membresías con límites.

Monorepo de un solo repo git: `backend/` es Express + TypeScript + Prisma y `frontend/` es Next.js 16 con App Router. La base es Postgres en Supabase.

**Git:** ya existe historial en `main` (los commits los hace el usuario cuando lo decida). No hacer commit hasta que lo pida.

## 2. Reglas de trabajo

- **Preguntar antes de cualquier decisión permanente** (tecnología, patrones). Lo simple y reversible se decide y se anota en `docs/PENDIENTES_POR_APROBAR.md` (gitignored y corto: lo aprobado se borra).
- El usuario quiere **objetividad total**: cuestionar sus decisiones con criterio técnico, distinguir parches de soluciones de fondo y no darle por su lado.
- Velocidad, pero bien hecho y escalable, sin sobreingeniería.
- **Sin comentarios en el código**, en ningún lado. Lo vigila un linter en ambos proyectos.
- **Migraciones:**
  - Las aplica el usuario con `npx prisma migrate deploy`. El agente nunca conecta a la base, nunca hace deploy y nunca lee `.env`.
  - Se generan offline con `prisma migrate diff --from-schema <copia previa> --to-schema prisma/schema.prisma --script`, y el SQL manual (`CHECK`, únicos parciales, RLS, guardas) se agrega a mano.
  - Nunca editar una migración ya aplicada.
- **Nunca leer `backend/.env` ni `frontend/.env` / `frontend/.env.local`.**
- **Datos de ejemplo:** usar "Ana Ruiz" / `ana@correo.com`, nunca el nombre real del usuario.
- **Idioma:** responder al usuario en español. El código y la API van en inglés; las URLs y los textos visibles, en español.
- Skill personal en `C:\Users\Operaciones\.agents\skills\personal-dev-workflow\SKILL.md`, junto con `poteto-engineering-workflow` y `minimal-solution-ponytail`.

## 3. Documentación (fuente de verdad, leer primero)

- `docs/ARQUITECTURA.md`: stack backend, módulos, piezas compartidas reutilizables, errores, contrato OpenAPI, DI manual, estrategia de Storage, entitlements y restricciones serverless.
- `docs/DOMINIO.md`: reglas de negocio de permisos, personas, invitaciones, membresías y almacenamiento.
- `docs/MODELO_DATOS.md`: diagramas ER, restricciones en la base y borrado.
- `docs/FRONTEND.md`: arquitectura del frontend, **catálogo de componentes y cuándo usar cada uno**, helpers/hooks compartidos y testing.
- `docs/pantallas/`: descripción de cada pantalla y cómo funciona (`PERSONAS.md`, `RED.md`, `AVISOS.md`, `RECUERDOS.md`, `PERFIL.md`, `SEGURIDAD.md`, `PRIVACIDAD.md`, `BUSCAR.md`, `NO_ENCONTRADO.md`, `MEMBRESIA.md`).
- `docs/contratos/`: contratos de backend por pantalla (`PERSONAS.md`, `RED.md`, `AVISOS.md`, `RECUERDOS.md`, `PERFIL.md`, `PRIVACIDAD.md`, `BUSCAR.md` y `MEMBRESIA.md` Fase 1 + Fase 2 Stripe, todos implementados; los endpoints de «Hoy» viven dentro de `PERSONAS.md`, `RECUERDOS.md` y `AVISOS.md`).
- `docs/SUPABASE.md`: checklist de todo lo que se configura a mano en Supabase, para repetirlo en producción.
- `docs/PIRAMIDE.md`: pirámide de poteto y reglas de lint.
- `docs/PENDIENTES_POR_APROBAR.md`: lista corta de "para después".
- `.claude/skills/como-funciona-dandays/SKILL.md`: mapa integral de cómo funciona Dandays (dominio, rutas, módulos, permisos, storage y avisos).
- `.claude/skills/base-de-datos/SKILL.md`: cómo se modela y se migra la base.
- `.claude/agents/`: `code-reviewer`, `poteto-reviewer`, `frontend-dev`.

## 4. Stack decidido

**Backend**
- Node 22, Express 5, TypeScript compilado a CommonJS.
- Prisma 7 con `@prisma/adapter-pg`: `DATABASE_URL` usa el pooler (6543) y `DIRECT_URL` la conexión directa (5432) para migrar.
- Zod 4, `jose` para verificar el JWT de Supabase con JWKS, Vitest 5, ESLint estricto con reglas locales, Prettier.
- API REST en inglés bajo `/api/v1`, con catálogo de errores tipado (`ERROR_CATALOG`) y `requestId`.
- `defineRoute` obligatorio: soporta `auth: true`, `account: true` (resuelve `accountId` en el middleware vía `PrismaAccountResolver` o responde `404 ONBOARDING_REQUIRED`), respuestas JSON y `204 No Content`. Genera OpenAPI (`backend/openapi.json`) y Scalar en `GET /api/v1/docs` (solo fuera de producción).
- Patrón repository y DI manual por módulo.

**Base de datos**
- Solo Postgres (MongoDB descartado); JSONB para datos flexibles.
- RLS activado sin políticas en todas las tablas: Prisma entra como owner.

**Servicios externos**
- Auth: Supabase Auth.
- Storage: buckets privados `avatars` y `memories` en Supabase Storage detrás de `FileStorage`, guardando **solo rutas relativas** en Postgres para migrar a AWS S3 después sin tocar la BD.
- Correo: Resend detrás de `EmailSender` (`ResendEmailSender`), solo para invitaciones. `EMAIL_FROM` es opcional (default `Dandays <onboarding@resend.dev>` para pruebas).
- Notificaciones solo dentro de la app, consultando cada 5 minutos.
- Deploy en Vercel para los dos proyectos. CI diferido.

**Frontend**
- Next.js 16.5 (`proxy.ts`, `cacheComponents: true`, `partialPrefetching: true`, `await io()` en `createSupabaseServerClient()`), React 19, Tailwind 4, Vitest 5 (`vitest.config.mts` con proyectos `unit` en `node` y `ui` en `jsdom` + Testing Library).
- Sesión en cookies con `@supabase/ssr`; `proxy.ts` deja pasar rutas públicas antes de refrescar sesión y protege el resto.
- Formularios con Server Actions, `useActionState`, Zod, `useFormAction` y `parseFormData`.
- Atomic Design con `components/` 100% neutro al dominio y variantes de unión cerrada (`Button`, `IconButton`, `Chip`, `UnstyledButton`, `SubmitButton`, `ButtonLink`, `BrandLogo`, `Avatar`, `FormField`, `DateField`, `SelectField`, `SearchInput`, `DashboardCard`, `RetryPanel`, `Toast`, `Modal`, `ConfirmDialog`).
- Un contexto global por responsabilidad, todos memoizados con `useMemo`: `ToastProvider`, `ProfileProvider`, `NotificationsProvider` (conteo/polling de avisos cada 5 min + throttle 30 s) y `LinkRequestModalProvider` (modal global de aceptar solicitud). `AuthStateListener` solo escucha `SIGNED_OUT`.
- Cliente de la API con `openapi-fetch` y tipos generados en `frontend/src/lib/api/schema.d.ts` (`npm run api:types`).

## 5. Estado actual

**Base de datos**
- Migraciones `0_init` a `10_privacy`: **generadas y aplicadas**. Migraciones **`11_social_notifications`**, **`12_membership`** y **`13_stripe_billing`** (`stripe_events` con RLS para idempotencia transaccional de webhooks): **generadas offline, pendientes de aplicar con `npx prisma migrate deploy`**. Buckets privados `avatars` y `memories` creados en Supabase Storage.

**Backend hecho y verificado** (`typecheck`, `lint` con aislamiento de `stripe` en `src/infra/`, `format:check`, `build`, `openapi:generate` y **194/194 tests** en 36 archivos pasan, incluidos `prisma-rls.test.ts` y `openapi-sync.test.ts`)
- Estructura base, errores (`FOLDER_NOT_EMPTY`, `INVALID_FOLDER_MOVE`, `FOLDER_TOO_DEEP`, `INVALID_COVER`, `TOO_MANY_FILES`, `MEDIA_TYPE_NOT_ALLOWED`, `FILE_TOO_LARGE`, `MEDIA_NOT_UPLOADED`, `LINK_REQUESTS_PAUSED`, `PLAN_LIMIT_REACHED` con `{ limit, used, max }`, más códigos de membresía/pagos `NOT_SUBSCRIPTION_OWNER`, `PERSON_NOT_LINKED`, `ALREADY_IN_PLAN`, `ALREADY_IN_ANOTHER_FAMILY`, `FAMILY_INVITATION_PENDING`, `FAMILY_INVITATION_NOT_PENDING`, `HAS_PAID_PLAN`, `CANNOT_REMOVE_OWNER`, `PAYMENT_FAILED`, `BILLING_UNAVAILABLE`), `defineRoute` con `account: true` y `204` (única excepción documentada: `POST /api/v1/billing/webhook` montado en `app.ts` con `express.raw` antes de `express.json()`).
- Auth con JWT/JWKS, `requireAuth`, `getAuth`, `createRequireAccount` (`PrismaAccountResolver`), **`AccessResolver` (`shared/access/` + `infra/prisma-access-resolver.ts`)** con CTE recursiva de herencia de permisos, **`prisma-access-summary.ts` y `prisma-folder-covers.ts` (`infra/`)** compartidos entre repositorios y **`ViewerIdentityResolver` (`shared/persons/` + `infra/prisma-viewer-identity-resolver.ts`)** para personalizar apodo y foto según la cuenta que mira (incluyendo `GET /folders/:folderId`).
- Storage compartido (`shared/storage/file-storage.ts`, `avatar.ts`, `media-rules.ts` con `summarizeMemoryMedia` e `infra/supabase-file-storage.ts`): subida firmada, firma en batch (`createSignedReadUrls`), `stat(path)` vía `.info(path)`, degradación a `null` y borrado best-effort.
- Correo (`shared/email/email-sender.ts`, `infra/resend-email-sender.ts`), pagos (`shared/billing/payment-gateway.ts`, `infra/stripe-payment-gateway.ts`), hash HMAC-SHA256 (`shared/crypto/email-hash.ts`) y utilidades de fecha de calendario (`shared/format/calendar-date.ts`).
- Entitlements por suscripción (`storage_bytes` midiendo `ready` + `pending` de todas las cuentas cubiertas por la suscripción en `PrismaEntitlementsProvider` — bolsa compartida en plan Familiar; mantiene acceso en `active` y `past_due`, suma `subscription_addons` al límite efectivo y soporta la feature `storage_addons`; las fotos de perfil no cuentan).
- Consultas por lote O(1) en `prisma-shared.repository.ts` (`GET /shared`) y `prisma-memories.repository.ts` (`GET /memories/on-this-day` y `GET /memories` sin lecturas duplicadas del árbol de ramas).
- Módulos implementados y publicados en `backend/openapi.json`:
  - `health`, `me` (`GET/POST/PATCH /me` con `createdAt` y borrado de avatar anterior, `GET/PATCH /me/privacy`, `GET /usernames/:username/availability` con hasta 3 `suggestions`, `POST /me/avatar-upload`), `tags`, `persons` (incluye `GET /persons/birthdays` y `GET /persons/graph?tagId=`), `link-requests` (incluye `403 LINK_REQUESTS_PAUSED`), `email-invitations`, `notifications` (con verificación en vivo y degradación a `unavailable` para avisos de ramas, recuerdos, actividad social, invitaciones familiares y cobro del sistema con `actor: null`), `users` (respetando `discoverable_by` y devolviendo `acceptsRequests`)
  - **`folders`**: `GET /folders`, `GET /folders/:folderId`, `POST /folders`, `PATCH /folders/:folderId`, `DELETE /folders/:folderId`, `PUT /folders/:folderId/cover`, `GET /folders/:folderId/cover-options`
  - **`memories`**: `GET /memories`, `GET /memories/years`, `GET /memories/on-this-day`, `GET /folders/:folderId/memories`, `GET /persons/:personId/memories`, `POST /memories`, `GET /memories/:memoryId`, `PATCH /memories/:memoryId`, `DELETE /memories/:memoryId`, `PUT /memories/:memoryId/mentions`, `PUT /memories/:memoryId/cover` (dividido en `memories.types.ts`, `memories.presenter.ts` y `memories.service.ts`)
  - **`media`**: `GET /memories/:memoryId/media`, `POST /memories/:memoryId/media/uploads` (lote máx. 20, 15/25/50 MB, `PLAN_LIMIT_REACHED`), `POST /media/:mediaId/complete` (verifica objeto vía `stat` y emite aviso agrupado `memory_media_added`), `DELETE /media/:mediaId`
  - **`comments`**: `GET /memories/:memoryId/comments`, `POST /memories/:memoryId/comments`, `DELETE /comments/:commentId` (autor o dueño, sin edición)
  - **`reactions`**: `PUT/DELETE /memories/:memoryId/like`, `PUT/DELETE /media/:mediaId/like`, `GET /memories/:memoryId/likes`
  - **`access`**: `GET/PUT /folders/:folderId/access`, `GET/PUT /memories/:memoryId/access` (herencia, personas/etiquetas, niveles `comment`/`contribute` y emisión deduplicada de avisos)
  - **`shared`**: `GET /shared`, `GET /shared/:ownerUserId`
  - **`search`**: `GET /search?q=&scope=all|mine|shared&limit=&cursor=` (búsqueda portable sin acentos/mayúsculas en ramas y recuerdos propios/compartidos, menciones solo en propios y `otherScopeHasResults`)
  - **`membership`**: `GET /membership` (incluye `billingEnabled` y `billing` real para `owner`), `GET /membership/catalog`, `GET /membership/invitable-persons`, `POST /membership/invitations`, `DELETE /membership/invitations/:invitationId`, `POST /membership/invitations/:invitationId/accept`, `POST /membership/invitations/:invitationId/decline`, `DELETE /membership/members/:userId`, `POST /membership/leave`
  - **`billing`** (patrón repository `BillingRepository` + `PaymentGateway`): `POST /billing/checkout`, `POST /billing/portal`, `GET /billing/invoices`, `POST /membership/addons/preview`, `POST /membership/addons`, `DELETE /membership/addons/:subscriptionAddonId`, `POST /membership/addons/:subscriptionAddonId/keep`, `POST /billing/webhook` (idempotente con `stripe_events`, compatible con Vercel serverless)

**Frontend hecho y verificado** (`api:types`, `typecheck`, `lint` con `max-use-state`, `no-raw-controls`, `reducer-in-dedicated-file`, allowlist de `components/`, fronteras de SDK `openapi-fetch`/`@supabase/*`, `server-only`, `ApiErrorCode` tipado desde OpenAPI, memoización de contextos, `useEffect` con dependencias, sin `&&` en JSX, `no-unused-vars`/`no-unused-expressions` como error, `no-floating-promises` y `switch-exhaustiveness-check`, `format:check` y **247/247 tests** en 63 archivos pasan)
- Auth completa (incluye `?next=` seguro en `proxy.ts` y `/entrar` con aviso lavanda), `/bienvenida`, `AppShell` + `AppNavigationShell` (con barra lateral desplegable/colapsable con persistencia en cookie, `useDismissibleLayer` y menú de cuenta enlazado a `/cuenta/*`), páginas 404 neutras (`app/not-found.tsx` y `app/(app)/not-found.tsx`), `/avisos` (incluye acciones inline Aceptar/Rechazar en invitaciones familiares e ícono de alerta del sistema en cobro fallido), `/personas` (cuadrícula + **Vista de red** `/personas?vista=red` en escritorio con SVG propio, 1–2 anillos, curvas moradas mutuas, panel derecho y aviso solo-escritorio en celular), `/personas/[personId]`.
- **Pantalla de inicio «Hoy» (`/`):** saludo con zona horaria real del navegador en cookie `dandays_tz` (`TimezoneSync`, fallback `America/Mexico_City`), tarjeta «Un día como hoy» con botón «Mostrar otro», próximos cumpleaños, últimos avisos (con acciones Aceptar/Rechazar compartidas vía `useNotificationActions`), tarjeta «Compartido contigo» (`SharedPreviewCard`) y atajos rápidos.
- **Cuenta (`/cuenta/perfil`, `/cuenta/seguridad`, `/cuenta/privacidad`, `/cuenta/membresia`, `/cuenta/membresia/planes` y `/cuenta/{ayuda,comentarios}`):** Mi perfil (edición de nombre/usuario/foto, tarjeta «Así te ven», correo enmascarado en servidor, guardia de cambios sin guardar), **Cuenta y seguridad** (Supabase Auth, verificación de contraseña con cliente efímero, envío directo de recuperación, cierre de las demás sesiones), **Privacidad** (guardado inmediato optimista por tarjeta, reversión automática en error, confirmación al pausar solicitudes, `showNetwork` en vivo y efectos «No recibe solicitudes» / «Nadie con ese nombre» en «Agregar persona» y «Vincular persona»), **Membresía y pagos con Stripe** (plan actual, bolsa compartida de espacio, familia con invitaciones in-app, tarjeta de pagos/tarjeta/Customer Portal, facturas descargables, modal de agregar espacio con preview de prorrateo + 3D Secure + error de tarjeta, quitar/mantener complementos, banner de regreso de Stripe con polling de lectura y comparador `/cuenta/membresia/planes` con selector de ciclo dinámico según `prices.active`), y `UnderConstruction` para Ayuda y Comentarios.
- **Ramas, Recuerdos y Buscador completos:** `/recuerdos` (+ buscador unificado `?q=&en=` con resaltado `<mark>`, modo móvil con «Cancelar» y filtro Todo/Míos/Compartidos, + línea de tiempo `?vista=tiempo`), `/recuerdos/ramas/[folderId]`, `/recuerdos/[memoryId]`, `/recuerdos/[memoryId]/fotos` (galería dedicada + `?foto=<mediaId>`), `/recuerdos/compartidos` y `/recuerdos/compartidos/[userId]`, con enlaces reales desde `PLAN_LIMIT_REACHED` en `MediaUploadPanel` hacia `/cuenta/membresia/planes` y `/cuenta/membresia`.

## 6. Siguiente tarea

1. **Probar flujo completo de Membresía con Stripe en Test Mode** (aplicar migraciones `11`–`13`, cargar precios mensuales en `prices` y probar Checkout, webhook, Portal, complementos y familia).
2. **Cerrar rutas restantes de `/cuenta/*` y legal:** Ayuda y Términos/Aviso de privacidad (conforme el usuario entregue diseños).
3. **«Me gusta» en comentarios** (diferido a siguiente entrega).

## 7. Después (en orden tentativo)

1. Vista de red en celular (`M-Personas-Red`) y cambio de ciclo con complementos (`POST /billing/change-plan`) tras la beta.
2. Media y almacenamiento a escala (thumbnails en backend/worker + cron de limpieza de `pending` + CloudFront/S3 + `unaccent`/`pg_trgm` GIN en Postgres si crece el volumen).
3. Pendientes por aprobar: ver `docs/PENDIENTES_POR_APROBAR.md`.
