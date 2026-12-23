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
- `docs/pantallas/`: descripción de cada pantalla y cómo funciona (`PERSONAS.md`, `RED.md`, `AVISOS.md`, `RECUERDOS.md`, `PERFIL.md`, `SEGURIDAD.md`, `PRIVACIDAD.md`, `BUSCAR.md`, `NO_ENCONTRADO.md`, `MEMBRESIA.md`, `ENLACE_PUBLICO.md`).
- `docs/contratos/`: contratos de backend por pantalla (`PERSONAS.md`, `RED.md`, `AVISOS.md`, `RECUERDOS.md`, `PERFIL.md`, `PRIVACIDAD.md`, `BUSCAR.md` y `MEMBRESIA.md` Fase 1 + Fase 2 Stripe, todos implementados, más `ENLACE_PUBLICO.md`, diseñado y sin implementar; los endpoints de «Hoy» viven dentro de `PERSONAS.md`, `RECUERDOS.md` y `AVISOS.md`).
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
- Un contexto global por responsabilidad, todos memoizados con `useMemo`: `ToastProvider`, `ProfileProvider`, `NotificationsProvider` (conteo/polling de avisos cada 5 min + throttle 30 s) `LinkRequestModalProvider` (modal global de aceptar solicitud) y `PersonQuickCreateProvider` (modal global de «Agregar persona» que se abre desde otras features, montado como `GlobalCreatePersonDialog` en `app/(app)/layout.tsx`). `AuthStateListener` solo escucha `SIGNED_OUT`.
- Cliente de la API con `openapi-fetch` y tipos generados en `frontend/src/lib/api/schema.d.ts` (`npm run api:types`).

## 5. Estado actual

**Base de datos**
- Migración `14_person_details_and_memory_emotion`: **generada offline, PENDIENTE de aplicar** por el usuario (ver sección «Sesión: arreglos del feedback»).
- Migraciones `0_init` a `13_stripe_billing`: **generadas y aplicadas** (la `13` tuvo un BOM UTF-8 que Postgres rechazó; ya corregido, `prisma-rls.test.ts` ahora lo detecta). Buckets privados `avatars` y `memories` creados en Supabase Storage.
- **Precios en BD (Stripe Test Mode):** los 5 precios mensuales (Personal \$49, Familiar \$99, +20/+50/+100 GB a \$19/\$39/\$69) se cargan en `prices` con su `stripe_price_id` (`price_...`, **nunca `prod_...`**). El SQL usa `'month'::billing_interval` y `addons.key` = `storage_20gb|storage_50gb|storage_100gb`.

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

**Frontend hecho y verificado** (`api:types`, `typecheck`, `lint` con `max-use-state`, `no-raw-controls`, `reducer-in-dedicated-file`, allowlist de `components/`, fronteras de SDK `openapi-fetch`/`@supabase/*`, `server-only`, `ApiErrorCode` tipado desde OpenAPI, memoización de contextos, `useEffect` con dependencias, sin `&&` en JSX, `no-unused-vars`/`no-unused-expressions` como error, `no-floating-promises` y `switch-exhaustiveness-check`, `format:check` y **251/251 tests** en 64 archivos pasan)
- Auth completa (incluye `?next=` seguro en `proxy.ts` y `/entrar` con aviso lavanda), `/bienvenida`, `AppShell` + `AppNavigationShell` (con barra lateral desplegable/colapsable con persistencia en cookie, `useDismissibleLayer` y menú de cuenta enlazado a `/cuenta/*`), páginas 404 neutras (`app/not-found.tsx` y `app/(app)/not-found.tsx`), `/avisos` (incluye acciones inline Aceptar/Rechazar en invitaciones familiares e ícono de alerta del sistema en cobro fallido), `/personas` (cuadrícula + **Vista de red** `/personas?vista=red` en escritorio con SVG propio, 1–2 anillos, curvas moradas mutuas, panel derecho y aviso solo-escritorio en celular), `/personas/[personId]`.
- **Pantalla de inicio «Hoy» (`/`):** saludo con zona horaria real del navegador en cookie `dandays_tz` (`TimezoneSync`, fallback `America/Mexico_City`), tarjeta «Un día como hoy» con botón «Mostrar otro», próximos cumpleaños, últimos avisos (con acciones Aceptar/Rechazar compartidas vía `useNotificationActions`), tarjeta «Compartido contigo» (`SharedPreviewCard`) y atajos rápidos.
- **Cuenta (`/cuenta/perfil`, `/cuenta/seguridad`, `/cuenta/privacidad`, `/cuenta/membresia`, `/cuenta/membresia/planes` y `/cuenta/{ayuda,comentarios}`):** Mi perfil (edición de nombre/usuario/foto, tarjeta «Así te ven», correo enmascarado en servidor, guardia de cambios sin guardar), **Cuenta y seguridad** (Supabase Auth, verificación de contraseña con cliente efímero, envío directo de recuperación, cierre de las demás sesiones), **Privacidad** (guardado inmediato optimista por tarjeta, reversión automática en error, confirmación al pausar solicitudes, `showNetwork` en vivo y efectos «No recibe solicitudes» / «Nadie con ese nombre» en «Agregar persona» y «Vincular persona»), **Membresía y pagos con Stripe** (plan actual, bolsa compartida de espacio, familia con invitaciones in-app, tarjeta de pagos/tarjeta/Customer Portal, facturas descargables, modal de agregar espacio con preview de prorrateo + 3D Secure + error de tarjeta, quitar/mantener complementos, banner de regreso de Stripe con polling de lectura y comparador `/cuenta/membresia/planes` con selector de ciclo dinámico según `prices.active`), y `UnderConstruction` para Ayuda y Comentarios.
- **Ramas, Recuerdos y Buscador completos:** `/recuerdos` (+ buscador unificado `?q=&en=` con resaltado `<mark>`, modo móvil con «Cancelar» y filtro Todo/Míos/Compartidos, + línea de tiempo `?vista=tiempo`), `/recuerdos/ramas/[folderId]`, `/recuerdos/[memoryId]`, `/recuerdos/[memoryId]/fotos` (galería dedicada + `?foto=<mediaId>`), `/recuerdos/compartidos` y `/recuerdos/compartidos/[userId]`, con enlaces reales desde `PLAN_LIMIT_REACHED` en `MediaUploadPanel` hacia `/cuenta/membresia/planes` y `/cuenta/membresia`.

## 6. Siguiente tarea

0. **Aplicar las migraciones `18_sent_email_invitations`, `19_memory_privacy_modes` y `20_person_relationships`** (`npx prisma migrate deploy` en `backend/`, además de `17` si aún no la aplicaste) y probar el Bloque 3 completo en local (galería rápida + «Enviadas» en `/avisos`, Privacidad vs Compartir + «Todos mis contactos» + privacidad al crear, y Relaciones privadas en `/personas/[personId]`).
1. **Verificar cancelación y avisos de Stripe:** tras aplicar la migración `15`, probar el flujo de Stripe de punta a punta (checkout → `subscription_started`, cancelar en Portal → `subscription_cancel_scheduled` + píldora «Se cancela», fin de periodo / cancelación definitiva → `subscription_ended`, cobro fallido → `subscription_payment_failed`). Tarjetas de prueba: éxito `4242 4242 4242 4242`, rechazo `4000 0000 0000 0002`, fondos `4000 0000 0000 9995`, 3D Secure `4000 0027 6000 3184`.
2. **Cerrar rutas restantes de `/cuenta/*` y legal:** Ayuda, Términos, Aviso de privacidad (incluyendo aviso previo de IA) y enlaces pendientes de la landing.
3. **Asistente de IA (voz + texto):** planificación arquitectónica dedicada (evaluar Railway vs Vercel serverless, límites por plan, voz en frontend vs backend).
4. **«Me gusta» en comentarios** (diferido a siguiente entrega).

### Operación local de Stripe

- Backend (`backend/.env`): `STRIPE_SECRET_KEY` y `STRIPE_WEBHOOK_SECRET`; sin ellas los endpoints responden `503 BILLING_UNAVAILABLE`.
- Webhook en local (Developers → Webhooks **no** se usa en local):
  `stripe listen --events checkout.session.completed,customer.subscription.created,customer.subscription.updated,customer.subscription.deleted,invoice.paid,invoice.payment_failed --forward-to http://localhost:4000/api/v1/billing/webhook`
  El `whsec_...` que imprime va en `STRIPE_WEBHOOK_SECRET`. Debe seguir corriendo mientras se prueba.
- Customer Portal: cancelar «al final del periodo» (el servicio sigue hasta el corte), actualizar tarjeta, facturas, cambio Personal↔Familiar sin cambio de intervalo.
- Cambiar un precio: crear `Price` nuevo en Stripe, `active = false` en la fila vieja de `prices`, insertar la nueva con `active = true` (clientes actuales conservan el suyo).

### Bugs corregidos en esta sesión (Stripe)

- **Bucle de toasts «Ya tienes el plan»:** `StripeReturnBanner` se re-disparaba tras `router.refresh()`; ahora detiene el sondeo al confirmar, valida una sola comprobación en vuelo y usa un estado `done`.
- **`Unique constraint ... stripe_subscription_id_key`:** varios webhooks simultáneos creaban la misma suscripción; ahora `syncSubscriptionFromWebhook` toma `pg_advisory_xact_lock` por suscripción de Stripe.
- **`GET /membership` con `Invalid UUID at owner.userId`:** si el dueño no aparecía entre las cuentas cubiertas, el repositorio lo busca directo en `account_members`.
- **Cancelación sin reflejo en Dandays:** Stripe marca `cancel_at` además de `cancel_at_period_end`; ahora se leen ambos en `StripePaymentGateway.retrieveSubscription`.
- **`P3018` en migración 13:** BOM UTF-8; archivo regenerado sin BOM y chequeo permanente añadido.

### Notas de producto (decisiones del usuario)

- Lanzamiento en **mensual**; el selector Mensual/Anual aparece solo al activar precios `year` en `prices`.
- Cancelación inmediata permitida con servicio hasta fin de periodo (configurado en el Portal de Stripe).
- Membresía **Founder** (primeras 5 familias, precio fijo de por vida) y complemento de **personas extra** (`addons.limit_key = 'accounts'`) quedan en `docs/PENDIENTES_POR_APROBAR.md` sin implementar.
- Todo lo de producción (productos Live, webhook en Vercel, llaves Live) está en `docs/SUPABASE.md` sección 7.

## Sesión: arreglos del feedback (diciembre 2026)

Cambios pedidos por el jefe tras revisar la app. Todo verificado por el agente de comandos: backend `typecheck`, `lint`, `format:check`, **194/194 tests** y `openapi:generate`; frontend `api:types`, `typecheck`, `lint`, `format:check` y **251/251 tests**. El `prisma migrate diff` coincide exacto con la migración 14. Revisado por `code-reviewer` y `poteto-reviewer`. **Sin commit.**

### Base de datos (migración 14, sin aplicar)

- Enum `person_life_status` (`unknown`, `alive`, `deceased`) y columnas en `persons`: `life_status` NOT NULL DEFAULT `'unknown'`, `phone VARCHAR(30)` y `email VARCHAR(254)`, ambas opcionales.
- Enum `memory_emotion` (`happy`, `sad`, `angry`, `nostalgic`, `grateful`, `excited`) y columna opcional `memories.emotion`.
- **Por confirmar antes de aplicar:** el usuario pidió feliz, triste y enojado; se agregaron nostalgia, gratitud y emoción. Quitar un valor de un enum después de aplicarlo exige otra migración.

### Personas

- `POST/PATCH /persons` aceptan `lifeStatus` (default `unknown`), `phone` (regex `^\+?[\d\s().-]{7,}$`) y `email` (se guarda en minúsculas); `''` se guarda como `null`. Los tres campos son **privados de la cuenta** que creó la persona y no se comparten con nadie.
- Las personas con `lifeStatus = deceased` **no salen en «Próximos cumpleaños»** (`listWithBirthday`).
- Frontend: `PersonFormModal` tiene un `SelectField` «Estado» (No indicado / Vive / Falleció) y los campos «Teléfono o WhatsApp» y «Correo electrónico». `PersonDetailsCard` los muestra en el perfil.
- Se descartaron, por decisión del usuario, el lugar de nacimiento y el nombre opcional.

### Recuerdos

- **Agregar una persona desde el recuerdo:** `MentionPickerPanel` muestra «¿No está en tu lista? · Agregar persona nueva». Eso abre el modal global de `PersonQuickCreateProvider` (`providers/PersonQuickCreateProvider.tsx` + `features/persons/components/GlobalCreatePersonDialog.tsx`) y, al guardar, la persona queda mencionada (`add_mention` en `memoryComposer.reducer.ts`). Se usó el provider porque una feature no puede importar de otra (`feature-boundaries`).
- **Emoción:** el campo `emotion` está en el contrato de crear, editar y detalle. El composer tiene un botón con `SmileIcon`, un panel de chips y un `RemovableChip`. El detalle muestra «Emoción: Feliz». Las etiquetas no tienen género («Con enojo», «Con nostalgia»…).
- **Privacidad en el composer (informativa):** debajo del encabezado se ve «Solo tú lo verás» o «Lo verán: …». Al crear o mover un recuerdo usa el acceso de la rama destino; al editar sin mover, el acceso propio del recuerdo. Los permisos se siguen cambiando desde el detalle.
- **Botón «Privacidad» en el detalle**, junto a «Compartir». Muestra el resumen («Solo tú» o los nombres) y abre el mismo diálogo de compartir. Aparece con la misma condición que «Compartir» (`viewer.canShare`).

### Avisos

- La campana (`NotificationsBellPopover`) pide `filter: 'unread'` y muestra solo los no leídos. «Marcar todo como leído» la vacía con la acción `clear_unread`. Un aviso marcado uno por uno sigue visible hasta cerrar la campana.
- `/avisos` sigue mostrando todos.

### Landing pública (implementada)

- Implementada fuera de `(app)` en `frontend/src/app/(marketing)/landing/` (`layout.tsx` + `page.tsx`) con componentes en `frontend/src/features/landing/components/`.
- `frontend/src/proxy.ts` reescribe `/` sin sesión hacia `/landing` (`rewriteKeepingSession`, preservando cookies sin perder la URL `/`) y redirige `/landing` con sesión hacia `/` («Hoy»).
- Encabezado con anclas (`#como-funciona`, `#privacidad`, `#planes`) + botones a `/crear-cuenta` y `/entrar`. Enlaces sin página pública todavía («Cómo cuidamos tu privacidad», «Aviso de privacidad», «Términos», «Ayuda», «Contacto») se muestran como pendientes/próximamente y están registrados en `docs/PENDIENTES_POR_APROBAR.md`.

### Avisos de pagos (migración 15, sin aplicar)

- Migración `15_billing_notifications`: agrega `subscription_started`, `subscription_cancel_scheduled` y `subscription_ended` al enum `notification_type`.
- `PrismaBillingRepository.syncSubscriptionFromWebhook` detecta transiciones idempotentes bajo `pg_advisory_xact_lock` y `BillingService.handleWebhook` emite el aviso solo al dueño de la cuenta.
- Frontend (`features/notifications/`): textos, badges por estado y navegación a `/cuenta/membresia` listos y probados.

### Enlace público y QR de recuerdos (migración 16, sin aplicar)

- Migración `16_memory_public_links`: enum `memory_public_link_access_mode` (`view_only`, `contribute`), tabla `memory_public_links` con índice parcial único de un enlace activo por recuerdo, `CHECK` de token base64url (22 chars) y RLS sin políticas.
- Backend (`modules/public-links/`): 4 endpoints del dueño (`GET/PUT/DELETE /memories/:memoryId/public-link`, `POST .../rotate`) y `GET /public/memories/:token` sin sesión con URLs firmadas de 10 min (`PUBLIC_MEDIA_READ_URL_TTL_SECONDS = 600`), encabezados `Cache-Control: no-store`, `X-Robots-Tag: noindex, nofollow`, `Referrer-Policy: no-referrer`, y **fotos, videos y audios** `ready` (sin menciones, comentarios, reacciones ni IDs internos).
- Frontend: sección «Enlace público y QR» dentro del diálogo Compartir (`PublicLinkSection.tsx` + `publicLink.reducer.ts`, librería `qrcode`, descarga PNG con título, hoja de impresión `@media print`, `navigator.share` en celular) y página pública `/r/[token]` (`features/public-memory/` + `app/r/[token]/`) con Open Graph genérico y estados cargando / 404 / sin fotos / error.
- **Permisos combinados:** con el enlace en `view_only`, el público solo ve sin cuenta mientras los invitados de Dandays con `contribute` siguen pudiendo subir fotos desde su cuenta. El modo `contribute` en el enlace público queda listo en el enum (responde `422 PUBLIC_LINK_MODE_UNAVAILABLE` en v1) para eventos futuros con inicio de sesión.

### Mejoras de calidad del `poteto-reviewer` aplicadas

- Script `npm run verify` (`typecheck && lint && format:check && test`) en backend y frontend para ejecutar antes de commit.
- Test automático `frontend/src/lib/api/schema-sync.test.ts` que valida `schema.d.ts` contra `backend/openapi.json`.
- `NotificationFilterParam` derivado directamente de `paths` en `features/notifications/types.ts`.
- `PersonQuickCreateProvider` exige ahora la prop obligatoria `dialog: ReactNode` para garantizar el montaje del modal.
- Regla ESLint en `frontend/eslint.config.mjs` prohibiendo `<svg>` inline en `src/features/` y `src/app/` (salvo lienzos artísticos/grafos), migrando íconos a `src/components/atoms/icons.tsx`.
- Test invariante `backend/src/shared/http/public-headers.test.ts` para cabeceras de seguridad en rutas `/public/*` y `PUBLIC_MEDIA_READ_URL_TTL_SECONDS` configurable desde `backend/.env` (default `600`).

### Bloques 1 y 2 · Reunión con Alex (migración 17, sin aplicar)

- **Bloque 1 (UX rápida en frontend):**
  - Menciones seleccionadas en `MentionPickerPanel` como tira horizontal compacta para no tapar los resultados de búsqueda.
  - Rama obligatoria sin preseleccionar al abrir «Nuevo recuerdo» desde `/recuerdos` raíz (preseleccionada solo al entrar desde una rama).
  - `PersonFormModal` con `variant: 'short' | 'full'` (usado en `short` desde `GlobalCreatePersonDialog`).
  - Botón rápido «Vincular» en tarjetas de `/personas` sin cuenta (abre `LinkPersonModal` con atajo a «Invitar por correo»).
- **Bloque 2 (migración `17_emotions_reactions_independent_covers` + full-stack):**
  - **50 emociones múltiples agrupadas en 5 familias:** `memories.emotions text[] NOT NULL DEFAULT '{}'` (migrando datos previos de `emotion` y eliminando el enum viejo), catálogo compartido en `backend/src/shared/memories/emotions.ts` y `frontend/src/lib/emotions.ts`, hasta 5 por recuerdo con descripción en hover (`title`), actualizado en recuerdos y `/r/[token]`.
  - **Reacciones múltiples (`like`, `love`, `haha`, `sad`, `wow`):** enum `reaction_kind` ampliado con índice único por usuario `(memory_id, user_id)` / `(media_id, user_id)`, `PUT /memories/:id/like` y `PUT /media/:id/like` aceptan `{ kind? }`, barra de 5 emojis en `MemoryLikesBar` y emoji por persona en `LikesListModal`.
  - **Comentario opcional al subir archivos:** campo opcional en `MediaUploadPanel` que publica el comentario ligado al primer archivo confirmado del lote.
  - **Portada independiente («Subir otra imagen»):** `cover_storage_key` excluyente con `cover_media_id` en `folders` y `memories`, endpoints `POST /folders/:id/cover/upload-url` y `POST /memories/:id/cover/upload-url`, `PUT .../cover` aceptando `{ storageKey }` con limpieza del anterior en Storage, y botón «Subir otra imagen» en `FolderCoverModal` y `MemoryCoverModal`.

### Bloque 3 · Reunión con Alex (migraciones 18, 19 y 20, sin aplicar)

- **3A · Galería rápida, reacciones agrupadas y «Enviadas» en `/avisos` (`18_sent_email_invitations`):**
  - `email_invitations` agrega `person_id` (FK compuesta `ON DELETE SET NULL (person_id)`), `to_email_hint` (correo enmascarado) y `dismissed_at`. Nuevos endpoints `GET /sent`, `POST /email-invitations/:id/resend` y `DELETE /email-invitations/:id`; `GET /notifications` agrega `counts.sent` y agrupa avisos no leídos recientes de `memory_liked` con `reactionKind` + `actorsCount`.
  - Frontend: pestaña «Enviadas» en `/avisos` (`SentInvitationsPanel`), pestañas por emoji en modal «Reacciones» (`?kind=`), y acciones rápidas inline en miniaturas de galería (`GalleryTileQuickActions` + `GalleryQuickCommentSheet`, debajo de cada foto en celular sin taparla).
- **3B · Privacidad vs Compartir en recuerdos + «Todos mis contactos» (`19_memory_privacy_modes`):**
  - `memories.view_mode` y `memories.upload_mode` (`only_me`, `inherit`, `contacts`, `selected`) + `access_grants_contribute_check` actualizado para permitir etiquetas con `contribute` en recuerdos.
  - `AccessResolver`, `shared`, `search` y `on-this-day` evalúan `contacts` dinámicamente (visible en Inicio «Compartido contigo» y `/recuerdos/compartidos` sin spamear notificaciones).
  - Frontend: modales separados `MemoryPrivacyModal` (quién ve y quién sube, con consistencia `upload -> view`, usado también en modo borrador desde «Nuevo recuerdo») y `MemoryShareLinkModal` (solo enlace y QR).
- **3C · Relaciones privadas entre personas (`20_person_relationships`):**
  - Tabla `person_relations` con `kind VARCHAR(40)` validado por catálogo ampliable en código (26 tipos en 4 grupos: Familia, Trabajo y escuela, Amistades y Mascotas), `related_form`/`person_form`, índice único por par `LEAST/GREATEST` y RLS sin políticas.
  - Módulo `person-relations` (`GET/POST/PATCH/DELETE /persons/:personId/relations`, inversión automática, `409 PERSON_RELATION_EXISTS`, 0 avisos) y tarjeta `PersonRelationsCard` (Lista + mini-red SVG `PersonRelationsGraph` + pestañas móviles `Recuerdos · Datos · Relaciones`, conservando intactos todos los controles de vincular/invitar).

### Planificación acordada · Asistente con IA (voz + texto, pendiente de implementar)

Decisiones arquitectónicas cerradas para retomar después (sin código ni migración todavía):
- **Infraestructura:** **Frontend en Vercel + Backend único modular Express en Railway** (HTTP + WebSocket en el mismo proceso, compartiendo `AccessResolver`, `PlanEntitlements` y `Services` sin microservicio extra; módulo `backend/src/modules/assistant/` aislado para poder extraerse mañana si escala por encima de cientos de sesiones simultáneas).
- **Un solo agente (no multi-agente):** un único agente con **system prompt modular por pantalla** (`modules/assistant/prompts/system-prompt.ts` + `screen-prompts.ts`, versionado con `PROMPT_VERSION = 'v1'`).
- **Proveedores y fallback (aislados en `backend/src/infra/ai/` con regla ESLint):**
  - **Texto:** primario **OpenAI** (`gpt-4o-mini`) → fallback automático **Gemini** (`gemini-2.5-flash`) mediante `FallbackTextAiProvider` (conmuta solo si falla antes del primer chunk).
  - **Voz:** **GPT-Live** (OpenAI Realtime WebSocket) detrás de `VoiceSessionProvider`, **fail-fast sin fallback** (`AI_VOICE_UNAVAILABLE`), sin mostrar transcripción en pantalla y con cronómetro real en servidor.
- **Tools seguras y confirmación:** `AssistantToolRegistry` con `kind: 'read' | 'write'`. Las tools `read` heredan `AccessResolver` directo; las tools `write` **nunca** mutan directo — generan una propuesta temporal (TTL 5 min) que solo se ejecuta al confirmar el usuario (`POST /api/v1/assistant/proposals/:id/confirm`).
- **Cuotas en `plan_limits` (bolsa compartida por suscripción):** `ai_voice_seconds_monthly` (`600` Gratis / `1800` Personal / `5400` Familiar) y `ai_text_tokens_monthly` (`200000`), más tabla `ai_usage_monthly` y columna `users.ai_consent_accepted_at` para el aviso/consentimiento legal previo (EE. UU.).
- **Puertos listos para escalar sin sobreingenierizar:** `AiGuardrail` (`basic-ai-guardrail.ts`) y `AiTelemetry` (`logger-ai-telemetry.ts` con `requestId`, proveedor, `fallbackUsed`, latencia, tokens/segundos y `promptVersion`, **sin loguear contenido privado**; enchufable a Langfuse/OTel en un solo archivo).
- **Fases al retomar:** Fase 0 (migración `17` de cuotas + consentimiento + despliegue en Railway) → Fase 1 (texto contextual solo lectura + fallback) → Fase 2 (tools `write` con confirmación) → Fase 3 (voz en tiempo real por WebSocket).

### Documentación actualizada

`docs/contratos/PERSONAS.md`, `docs/contratos/RECUERDOS.md`, `docs/contratos/ENLACE_PUBLICO.md`, `docs/pantallas/RECUERDOS.md`, `docs/pantallas/AVISOS.md`, `docs/pantallas/ENLACE_PUBLICO.md`, `docs/MODELO_DATOS.md`, `docs/DOMINIO.md`, `docs/FRONTEND.md`, `docs/PENDIENTES_POR_APROBAR.md` y las skills `como-funciona-dandays` y `base-de-datos`.

## 7. Después (en orden tentativo)

1. Vista de red en celular (`M-Personas-Red`) y cambio de ciclo con complementos (`POST /billing/change-plan`) tras la beta.
2. Media y almacenamiento a escala (thumbnails en backend/worker + cron de limpieza de `pending` + CloudFront/S3 + `unaccent`/`pg_trgm` GIN en Postgres si crece el volumen).
3. Pendientes por aprobar: ver `docs/PENDIENTES_POR_APROBAR.md`.
