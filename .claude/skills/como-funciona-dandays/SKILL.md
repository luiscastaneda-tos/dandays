---
name: como-funciona-dandays
description: Mapa integral de cómo funciona Dandays (dominio, pantallas, rutas, módulos de backend, permisos, identidad personalizada, storage, avisos y reglas de arquitectura). Úsala al iniciar cualquier tarea funcional, refactorización o revisión en este repositorio.
---

# Cómo funciona Dandays

Guía rápida y vigente de la aplicación para entender todas sus piezas sin leer el repositorio completo.

## 1. Qué es y arquitectura general

Dandays es un «Drive social» de recuerdos familiares y personales organizados en **ramas** (carpetas jerárquicas) y **recuerdos** con fotos, videos y audios, compartidos con **personas** (tengan o no cuenta en la app).

- **Monorepo:** `backend/` (Express 5 + TypeScript + Prisma 7 + PostgreSQL en Supabase) y `frontend/` (Next.js 16.5 App Router + React 19 + Tailwind 4 + `@supabase/ssr`).
- **Contrato tipado:** `backend/` genera `backend/openapi.json` desde Zod + `defineRoute`; `frontend/` genera `frontend/src/lib/api/schema.d.ts` con `npm run api:types` y consume la API únicamente desde el servidor vía `openapi-fetch`.
- **Autorización 100% en backend:** todas las tablas de Postgres tienen RLS activado sin políticas; Prisma entra como dueño y el backend valida JWT (JWKS de Supabase), cuenta activa (`account: true`) y permisos (`AccessResolver`).

## 2. Reglas clave del dominio

- **Todo contenido pertenece a una cuenta (`accountId`)**, nunca directo a un usuario. Hoy cada usuario tiene una cuenta personal (`role = owner`).
- **Persona ≠ usuario:** una `person` es mi ficha privada de alguien (apodo, foto, parentesco, cumpleaños opcional, estado vital `unknown|alive|deceased`, teléfono o WhatsApp y correo opcionales, etiquetas, incluso mascotas). Estado vital, teléfono y correo nunca salen de la cuenta dueña; las fallecidas no salen en «Próximos cumpleaños». Puede vincularse a un usuario real (`linked_user_id`) solo cuando acepta una solicitud de vínculo (`person_link_requests`).
- **Identidad personalizada por quien mira (`ViewerIdentityResolver`):** en recuerdos, aportaciones, comentarios, me gusta, compartidos y avisos, cada usuario ve a los demás con el apodo y foto que él mismo les puso en sus Personas; si no les puso uno (o no los tiene registrados), cae automáticamente al perfil público (`users`). Nunca se filtran apodos/fotos privados de una cuenta a otra.
- **Unirse y vincular son procesos independientes:**
  1. Invitación por correo (`email_invitations` vía Resend): neutra, guarda solo hash HMAC-SHA256 del correo para anti-spam y nunca revela si ya existe cuenta.
  2. Solicitud de vínculo (`person_link_requests`): dentro de la app, sin vencimiento, máximo 1 pendiente por persona/destino, cancelable por el remitente, rechazo silencioso con reenvío inmediato (tope 3 envíos/24 h al mismo usuario) y elección al aceptar entre vincular a una persona sin cuenta existente o crear una nueva.
- **Permisos y herencia (`AccessResolver` + `prisma-access-summary.ts`):**
  - Vincular a alguien **no da acceso** a ningún contenido; solo `access_grants` (sobre rama o recuerdo, a persona o etiqueta de la misma cuenta) da acceso.
  - Los permisos de rama se heredan hacia subramas con `inherits_access = true` y siempre son nivel `comment` (ver, comentar y dar me gusta).
  - El nivel `contribute` (además subir fotos, videos o audios) solo se otorga directo en un recuerdo a personas individuales (nunca a etiquetas), de forma inmediata al guardar en Compartir.
- **Aportaciones, comentarios, almacenamiento y membresías:**
  - Las aportaciones subidas por colaboradores solo las puede borrar el dueño del recuerdo; el espacio (`ready` + `pending`) se mide sobre la bolsa compartida de todas las cuentas de la misma suscripción (plan Familiar) a partir de la cuenta dueña del recuerdo. El límite efectivo suma `plan_limits.value + Σ(addons.value × quantity)` para suscripciones `active` o `past_due` con `storage_addons` (Personal y Familiar; Gratis nunca cobra ni tiene complementos). Las fotos de perfil no cuentan contra la cuota del plan.
  - Plan Familiar gestiona integrantes e invitaciones 100% dentro de la app (`family_invitations`, solo personas vinculadas con cuenta, sin vencimiento, rechazo silencioso y cupo reservado).
  - **Pagos con Stripe (`billing` detrás de `PaymentGateway` + `BillingRepository`):** solo los webhooks firmados (`POST /api/v1/billing/webhook`, cuerpo crudo `express.raw` antes de `express.json()` en `app.ts`, idempotencia transaccional con `stripe_events`) actualizan planes y complementos en Postgres (compatible con Vercel serverless). Las URLs de regreso (`?pago=listo|cancelado`, `?espacio=confirmar`) solo hacen polling de lectura contra `GET /membership`. Cancelar o bajar de plan queda activo hasta la fecha de corte (`cancel_at_period_end = true`), cancela `family_invitations` pendientes al corte y regresa a Gratis sin borrar recuerdos. Los ciclos (Mensual / Anual) se controlan por datos desde `prices.active`: si solo hay precios mensuales activos, el comparador oculta el selector Mensual/Anual y lo muestra automáticamente al activar precios anuales. Sin `STRIPE_SECRET_KEY`, el backend responde `503 BILLING_UNAVAILABLE`.
  - Los comentarios no se editan; solo los borra su autor o la cuenta dueña.
  - Los archivos se suben directo del navegador a buckets privados de Supabase Storage (`avatars` y `memories`) con URL firmada; en Postgres se guarda únicamente la ruta relativa (`avatar_path` / `storage_key`) para migrar a S3 sin tocar la base.
- **Avisos globales (`notifications`):**
  - Un único buzón por usuario (`user_id`, `type`, `payload JSONB` con IDs mínimos, nunca texto ni URLs congeladas).
  - Se hidratan en vivo al leer; los tipos ligados a permisos (`folder_shared`, `memory_shared`, `memory_collaboration_invited`, `memory_media_added`, `memory_commented`, `memory_liked`) validan acceso vigente y existencia del recurso/comentario/archivo, degradando a `unavailable` si se borró o se revocó el permiso. También incluye avisos de membresía/familia (`family_invitation_received` con Aceptar/Rechazar inline, `family_invitation_accepted`, `family_member_removed`, `family_member_left`) y cobro del sistema (`subscription_payment_failed`, `actor: null` sin «Alguien»).
  - Subir archivos de colaboradores emite `memory_media_added` agrupado en el aviso no leído reciente y solo al transicionar realmente de `pending` a `ready`. Comentarios (`memory_commented`) y me gusta nuevos (`memory_liked`, con deduplicación de 24 h contra spam) avisan al dueño del recuerdo y al colaborador que subió el archivo cuando aplica, excluyendo al propio actor.

## 3. Pantallas y rutas vigentes (`frontend/src/app/`)

- **Auth y onboarding:** `/entrar` (conserva `?next=` seguro con aviso lavanda cuando llegas desde un enlace protegido), `/crear-cuenta`, `/restaurar-contrasena`, `/nueva-contrasena`, `/enlace-vencido`, `/bienvenida`, más handlers `/auth/confirm`, `/auth/callback`, `/auth/signout` y páginas 404 neutras `app/not-found.tsx` y `app/(app)/not-found.tsx`.
- **«Hoy» (`/`):** tablero principal con zona horaria real del navegador en cookie `dandays_tz` (`TimezoneSync`, fallback `America/Mexico_City`), saludo, tarjeta «Un día como hoy» (`GET /memories/on-this-day`, con botón «Mostrar otro»), próximos cumpleaños (`GET /persons/birthdays`), últimos avisos con acciones rápidas, tarjeta «Compartido contigo» (`SharedPreviewCard`) y atajos para crear recuerdo o persona.
- **Personas (`/personas`, `/personas?vista=red`, `/personas/[personId]`):** álbum filtrable por cuenta y etiquetas, vista de red en escritorio (SVG propio con 1–2 anillos, curvas moradas mutuas que respetan `showNetwork`, panel derecho y `?tag=`/`?persona=`; aviso de escritorio en celular hasta diseñar `M-Personas-Red`), administración rápida de etiquetas, búsqueda de usuarios de Dandays respetando `discoverable_by` y `acceptsRequests` («No recibe solicitudes»), solicitudes de vínculo, invitaciones por correo y perfil de persona con sus recuerdos compartidos (`Todos / Tuyos / De <nombre>`).
- **Recuerdos (`/recuerdos`, `/recuerdos?q=&en=`, `/recuerdos/ramas/[folderId]`, `/recuerdos/[memoryId]`, `/recuerdos/[memoryId]/fotos`, `/recuerdos/compartidos`, `/recuerdos/compartidos/[userId]`):** ramas jerárquicas (hasta 10 niveles), portadas manuales o automáticas, buscador unificado (`GET /search`, sin acentos/mayúsculas, resaltado `<mark>`, filtro Todo/Míos/Compartidos y menciones solo en propios), línea de tiempo por año/rama, compositor con subida en lote, emoción opcional (`memories.emotion`), línea de privacidad informativa y «Agregar persona nueva» desde las menciones (vía `PersonQuickCreateProvider` + `GlobalCreatePersonDialog`), (máx. 20 archivos; 15/25/50 MB), galería dedicada con filtros/agrupación y selección múltiple, visor con me gusta y comentarios por foto, y modal unificado de Compartir (en el detalle también se abre con el botón «Privacidad», mismo permiso `viewer.canShare`).
- **Avisos (`/avisos` + campana en `AppNavigationShell`; la campana muestra solo no leídos, `/avisos` todos):** polling cada 5 min + throttle 30 s en `NotificationsProvider`, modal global de aceptar solicitud en `LinkRequestModalProvider` y acciones centralizadas en `useNotificationActions`.
- **Mi perfil y cuenta (`/cuenta/perfil`, `/cuenta/seguridad`, `/cuenta/privacidad`, `/cuenta/membresia`, `/cuenta/membresia/planes`):** edición de nombre, `@usuario` con disponibilidad/sugerencias y confirmación, foto con guardado inmediato y tarjeta «Así te ven»; **Cuenta y seguridad** con cambio de contraseña validado con cliente efímero, envío directo de recuperación, formas de entrar y cierre de las demás sesiones; **Privacidad** con guardado optimista inmediato por tarjeta (`findableBy`, `linkRequests` con confirmación al pausar y `showNetwork` conectado a la vista de red) y tarjeta «Esto siempre es privado»; **Membresía y facturación** (plan actual, bolsa compartida de espacio con suma de complementos y desglose por integrante, gestión de familia con invitaciones in-app, banner de invitaciones recibidas, pagos/tarjeta/facturas/Customer Portal vía Stripe, agregar/quitar/mantener complementos con prorrateo y 3D Secure, banner de regreso de Stripe con polling de lectura, y comparador de planes en `/cuenta/membresia/planes` con selector de ciclo dinámico según `prices.active`). Solo `/cuenta/{ayuda,comentarios}` muestran `UnderConstruction`.

## 4. Módulos y piezas clave del backend (`backend/src/`)

- **Módulos (`/api/v1`):** `health`, `me`, `tags`, `persons`, `link-requests`, `email-invitations`, `notifications`, `users`, `folders`, `memories` (`memories.types.ts`, `memories.presenter.ts`, `memories.service.ts`), `media`, `comments`, `reactions`, `access`, `shared`, `search`, `membership`, `billing`.
- **Infraestructura y compartidos:** `defineRoute` (`shared/http/contract/`), `ERROR_CATALOG` (`shared/errors/`), `AccessResolver` (`infra/prisma-access-resolver.ts`), `prisma-access-summary.ts` (`infra/`), `prisma-folder-covers.ts` (`infra/`), `ViewerIdentityResolver` (`infra/prisma-viewer-identity-resolver.ts`), `FileStorage` (`infra/supabase-file-storage.ts`), `media-rules.ts` (`summarizeMemoryMedia`), `PlanEntitlements` (`infra/prisma-entitlements-provider.ts`), `EmailSender` (`infra/resend-email-sender.ts`), `PaymentGateway` (`shared/billing/payment-gateway.ts` + `infra/stripe-payment-gateway.ts`, aislado por linter), `calendar-date.ts` (`shared/format/`). En frontend, `lib/api/auth-guard.ts` centraliza `requireAuthenticatedApi` / `redirectOnAuthError`, `lib/api/errors.ts` tipa `ApiErrorCode` desde OpenAPI y `lib/action-result.ts` provee `callServerAction`.
- **Eficiencia en consultas:** `prisma-shared.repository.ts` (`GET /shared`) y `prisma-memories.repository.ts` (`GET /memories/on-this-day` y `GET /memories`) usan consultas por lote `O(1)` sin bucles N+1 ni lecturas duplicadas del árbol de ramas.

## 5. Fuentes de verdad (leer antes de cambiar reglas)

- `docs/HANDOFF.md`: estado actual, conteo de pruebas y próximos pasos.
- `docs/DOMINIO.md` y `docs/MODELO_DATOS.md`: reglas de negocio, ER y constraints SQL.
- `docs/ARQUITECTURA.md` y `docs/FRONTEND.md`: catálogo de piezas reutilizables, componentes atómicos y convenciones.
- `docs/PIRAMIDE.md`: reglas deterministas de ESLint/TypeScript en ambos proyectos.
- `docs/PENDIENTES_POR_APROBAR.md`: funcionalidades diferidas (no agregar campos dummy).
- `.claude/skills/base-de-datos/SKILL.md`: recetas de migraciones 100% offline con `prisma migrate diff`.
