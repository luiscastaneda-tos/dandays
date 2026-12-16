# Contrato · Membresía, espacio extra y facturación

Estado: **Fase 1 y Fase 2 (Stripe) implementadas en backend y frontend** (migraciones `12_membership` y `13_stripe_billing` generadas offline, pendientes de aplicar con `npx prisma migrate deploy`). Se construyó en dos fases:
- **Fase 1 · desde la base, sin pasarela:** plan, espacio (bolsa compartida), catálogo, familia con invitaciones dentro de la app y sus avisos, y espacio extra asignado a mano en la base.
- **Fase 2 · con Stripe:** contratar y cambiar de plan, agregar y quitar espacio extra con cobro, método de pago, facturas y webhooks.

La pantalla se diseña completa desde el inicio; en Fase 1 las partes marcadas «Vía Stripe» se muestran con su estado vacío o deshabilitado (ver `docs/pantallas/MEMBRESIA.md`).

- Diseño: lienzo Design, sección "Dandays nuevo · Membresía (plan, espacio y familia)": tableros `Membresia`, `M-Membresia`, `Membresia-Planes`, `M-Membresia-Planes`, `Membresia-Gratis`, `Membresia-Familia`, `Membresia-Complementos` y `Membresia-Estados`.
- Pantalla: `docs/pantallas/MEMBRESIA.md`.
- Reglas: `docs/DOMINIO.md` (Membresías), `docs/ARQUITECTURA.md` (Permisos por membresía), `docs/MODELO_DATOS.md` y la skill `base-de-datos` (receta de límites).

## 1. Reglas de negocio

**Planes base** (`plans` + `plan_limits` + `plan_features`, editables en la base):

| Plan | `storage_bytes` | `accounts` | `storage_addons` | Cobro |
|---|---|---|---|---|
| `free` · Gratis | 1 GB | 1 | no | nunca |
| `personal` · Personal | 20 GB | 1 | sí | mensual o anual |
| `family` · Familiar | 100 GB | 4 | sí | mensual o anual |

- **Bolsa compartida (Familiar):** el espacio es uno solo para todas las cuentas de la suscripción. Uso de la suscripción = suma de los archivos `ready` y `pending` de los recuerdos de todas sus cuentas. Ya implementado en `PrismaEntitlementsProvider.storageBytesUsed`.
- **Desglose por integrante:** nombre, avatar y bytes usados por cada cuenta. Nunca títulos, carpetas ni nada del contenido.
- **Las fotos de perfil no cuentan** (ni del usuario ni de sus personas): ya es así porque solo se suma `media`.
- **Lugares (`accounts`):** cuentas cubiertas + invitaciones pendientes. Quien administra ocupa un lugar.

**Espacio extra (complementos):**
- Catálogo en la base (`addons`), inicial: +20 GB, +50 GB y +100 GB. Se pueden **acumular**: contratar dos veces +50 GB suma `quantity = 2`.
- Solo con la funcionalidad `storage_addons` en `plan_features` (hoy: `personal` y `family`). En `free` no hay complementos ni cobro: la pantalla invita a elegir un plan.
- `addons.active = false` retira un bloque del catálogo **sin tocar** a quienes ya lo tienen.
- En Familiar el espacio extra suma a la bolsa compartida.
- Límite efectivo = `plan_limits.value` + Σ(`addons.value` × `quantity`) de los complementos activos con la misma `limit_key`. No existe "ilimitado".

**Cobro y prorrateo (Fase 2, Stripe Subscription Items):**
- Plan y complementos son *items* de **una sola** suscripción de Stripe: mismo ciclo (mensual o anual) y **un solo cobro** en cada renovación.
- Agregar espacio a mitad de ciclo: Stripe cobra **hoy** solo la parte proporcional hasta la próxima renovación (`proration_behavior: 'always_invoice'`). Antes de confirmar, la pantalla muestra «Hoy pagas $X» y «A partir de tu próximo cobro el <fecha>: $Y».
- Quitar espacio extra, bajar de plan o cancelar la membresía: el usuario puede cancelar **en cualquier momento** y el cambio queda registrado de inmediato (`cancel_at_period_end = true`), pero el plan/espacio sigue activo **hasta la fecha de corte** (`current_period_end`). Al llegar la fecha de corte, pasa a Gratis y se cancelan sus invitaciones familiares pendientes.
- **Espacio excedido:** si al vencer el uso supera el nuevo límite, **nunca** se borra nada. Solo se bloquean nuevas subidas (`assertWithin` → `403 PLAN_LIMIT_REACHED`, como hoy) hasta liberar espacio o contratar más.

**Familia:**
- Cada integrante conserva su cuenta, su usuario y sus recuerdos privados. Entrar o salir del plan no mueve ni borra contenido.
- Solo quien administra (`subscriptions.owner_account_id`) invita, quita, contrata, cambia y paga.
- Al salir o ser quitado, la cuenta vuelve a Gratis. Si usa más de 1 GB entra en «espacio excedido».
- Si el plan Familiar se cancela o baja a Personal, **todas** las demás cuentas vuelven a Gratis al final del periodo.

**Invitaciones (dentro de la app, sin correo):**
- Quien administra invita **eligiendo a una de sus personas vinculadas** (`persons.linked_user_id` no nulo, de su cuenta). Las personas sin cuenta no se pueden invitar: la pantalla manda a invitarlas primero desde Personas.
- La invitación aparta un lugar mientras está pendiente. Quien administra la ve en `/cuenta/membresia` y puede cancelarla.
- La persona invitada recibe un aviso con **Aceptar** y **Rechazar**, y también ve la invitación en su propia `/cuenta/membresia`.
- **Aceptar:**
  - si está en Gratis, su cuenta pasa sola a la suscripción Familiar;
  - si administra un plan de pago activo propio, se rechaza con `HAS_PAID_PLAN`: primero cancela el suyo, para no pagar dos veces;
  - si ya es integrante de otro plan Familiar, se rechaza con `ALREADY_IN_ANOTHER_FAMILY`: primero sale de ese.
- **Rechazar** es en silencio: se libera el lugar y quien administra no recibe aviso (la invitación simplemente desaparece de su lista).
- Sin vencimiento, como las solicitudes de vínculo: sale de `pending` al aceptarse, rechazarse o cancelarse. Si el plan Familiar baja a un plan de 1 cuenta o se cancela al cierre, sus invitaciones pendientes se cancelan en automático.
- **Salir o ser quitado:** la cuenta vuelve sola a Gratis (1 GB) y conserva todo. Si usa más de 1 GB, queda en «espacio excedido».

**Stripe es la fuente de verdad del cobro:** el plan, su estado, el periodo y los complementos solo cambian en la base al procesar un **webhook firmado** de Stripe. Nunca se activa ni se cambia nada desde la URL de regreso de Checkout, del portal o de 3D Secure: esa vista solo muestra «Estamos confirmando…» y vuelve a leer la base hasta ver el cambio.

## 2. Datos

Migración offline `12_membership` (la aplica el equipo; los agentes no corren `migrate`). No cambia ni borra columnas existentes; todo es aditivo. RLS activado y sin políticas en cada tabla nueva.

### 2.1 Cambios en tablas existentes

```sql
ALTER TYPE "subscription_status" ADD VALUE 'past_due';

CREATE TYPE "billing_interval" AS ENUM ('month', 'year');

ALTER TABLE "subscriptions"
  ADD COLUMN "billing_interval" "billing_interval",
  ADD COLUMN "current_period_start" TIMESTAMPTZ(6),
  ADD COLUMN "current_period_end" TIMESTAMPTZ(6),
  ADD COLUMN "cancel_at_period_end" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "stripe_customer_id" TEXT,
  ADD COLUMN "stripe_subscription_id" TEXT;

CREATE UNIQUE INDEX "subscriptions_stripe_subscription_id_key" ON "subscriptions" ("stripe_subscription_id");
CREATE INDEX "subscriptions_stripe_customer_id_idx" ON "subscriptions" ("stripe_customer_id");
```

- Todas nulas para `free` y para las suscripciones que ya existen: nadie cambia al aplicar la migración.
- `past_due` = Stripe no pudo cobrar y está reintentando. **Sigue dando acceso** (ver 2.5).
- Una suscripción de pago guarda el periodo que manda Stripe por webhook; la base es un espejo, Stripe es la fuente de verdad del cobro.

### 2.2 Tablas nuevas

```sql
CREATE TABLE "addons" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "key" TEXT NOT NULL UNIQUE,
  "name" TEXT NOT NULL,
  "limit_key" TEXT NOT NULL,
  "value" BIGINT NOT NULL CHECK ("value" > 0),
  "active" BOOLEAN NOT NULL DEFAULT true,
  "sort_order" INTEGER NOT NULL DEFAULT 0,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now()
);

CREATE TABLE "prices" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "plan_id" UUID REFERENCES "plans"("id") ON DELETE RESTRICT,
  "addon_id" UUID REFERENCES "addons"("id") ON DELETE RESTRICT,
  "interval" "billing_interval" NOT NULL,
  "amount_cents" INTEGER NOT NULL CHECK ("amount_cents" >= 0),
  "currency" CHAR(3) NOT NULL DEFAULT 'mxn',
  "stripe_price_id" TEXT UNIQUE,
  "active" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  CHECK (("plan_id" IS NULL) <> ("addon_id" IS NULL))
);
CREATE UNIQUE INDEX "prices_plan_active_key" ON "prices" ("plan_id", "interval", "currency") WHERE "active" AND "plan_id" IS NOT NULL;
CREATE UNIQUE INDEX "prices_addon_active_key" ON "prices" ("addon_id", "interval", "currency") WHERE "active" AND "addon_id" IS NOT NULL;

CREATE TABLE "subscription_addons" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "subscription_id" UUID NOT NULL REFERENCES "subscriptions"("id") ON DELETE CASCADE,
  "addon_id" UUID NOT NULL REFERENCES "addons"("id") ON DELETE RESTRICT,
  "quantity" INTEGER NOT NULL CHECK ("quantity" >= 1),
  "cancel_at_period_end" BOOLEAN NOT NULL DEFAULT false,
  "stripe_subscription_item_id" TEXT UNIQUE,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  UNIQUE ("subscription_id", "addon_id")
);

CREATE TYPE "family_invitation_status" AS ENUM ('pending', 'accepted', 'declined', 'canceled');

CREATE TABLE "family_invitations" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "subscription_id" UUID NOT NULL REFERENCES "subscriptions"("id") ON DELETE CASCADE,
  "from_user_id" UUID NOT NULL REFERENCES "users"("id") ON DELETE RESTRICT,
  "to_user_id" UUID NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "status" "family_invitation_status" NOT NULL DEFAULT 'pending',
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  CHECK ("from_user_id" <> "to_user_id")
);
CREATE UNIQUE INDEX "family_invitations_pending_key" ON "family_invitations" ("subscription_id", "to_user_id") WHERE "status" = 'pending';
CREATE INDEX "family_invitations_to_user_idx" ON "family_invitations" ("to_user_id") WHERE "status" = 'pending';

ALTER TABLE "addons" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "prices" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "subscription_addons" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "family_invitations" ENABLE ROW LEVEL SECURITY;
```

- `subscription_addons`: una fila por bloque y suscripción; acumular = subir `quantity`. Quitar con `cancel_at_period_end = true`; la fila se borra al cerrar el periodo.
- `prices`: un precio por plan o complemento, ciclo y moneda. `stripe_price_id` es nulo en Fase 1. Cambiar un precio = desactivar la fila y crear otra; las suscripciones viejas conservan su precio en Stripe.
- `family_invitations`: de usuario a usuario dentro de la app, sin correo. `to_user_id` sale del `linked_user_id` de la persona elegida; no se guarda la persona porque el nombre se hidrata en vivo con `ViewerIdentityResolver` (así quien administra ve su propio apodo). Sin vencimiento, como `person_link_requests`.
- Prisma: modelos `Addon`, `Price`, `SubscriptionAddon` y `FamilyInvitation`, con `@@map` en snake_case. Las relaciones nuevas se agregan en `Plan`, `Subscription` y `User`.

### 2.3 Datos iniciales (en la misma migración)

```sql
INSERT INTO plan_features (plan_id, feature_key)
SELECT id, 'storage_addons' FROM plans WHERE key IN ('personal', 'family')
ON CONFLICT DO NOTHING;

INSERT INTO addons (key, name, limit_key, value, sort_order) VALUES
  ('storage_20gb', '+20 GB', 'storage_bytes', 21474836480, 1),
  ('storage_50gb', '+50 GB', 'storage_bytes', 53687091200, 2),
  ('storage_100gb', '+100 GB', 'storage_bytes', 107374182400, 3)
ON CONFLICT (key) DO NOTHING;
```

Los precios (`prices`) **no** van en la migración: se cargan en la base cuando se definan (los del diseño son de ejemplo) y en Fase 2 se ligan con su `stripe_price_id`.

### 2.4 Avisos nuevos

En la misma migración, en la tabla global `notifications` (payload mínimo con ids, hidratación en vivo y degradación a `unavailable`, como `docs/contratos/AVISOS.md`):

```sql
ALTER TYPE "notification_type" ADD VALUE 'family_invitation_received';
ALTER TYPE "notification_type" ADD VALUE 'family_invitation_accepted';
ALTER TYPE "notification_type" ADD VALUE 'family_member_removed';
ALTER TYPE "notification_type" ADD VALUE 'family_member_left';
ALTER TYPE "notification_type" ADD VALUE 'subscription_payment_failed';
```

| `type` | Para | Payload | `target` al leer | Degrada a `unavailable` |
|---|---|---|---|---|
| `family_invitation_received` | la persona invitada | `{ actorUserId, invitationId }` | `{ kind: "family_invitation", invitationId, status, planName }` | Nunca: si ya no está pendiente, `status` lo dice y la fila no muestra botones. |
| `family_invitation_accepted` | quien administra | `{ actorUserId, subscriptionId }` | `{ kind: "membership" }` | Si quien recibe ya no administra esa suscripción. |
| `family_member_removed` | quien fue quitado | `{ actorUserId, subscriptionId }` | `{ kind: "membership" }` | Nunca (lleva a su propia Membresía, ya en Gratis). |
| `family_member_left` | quien administra | `{ actorUserId, subscriptionId }` | `{ kind: "membership" }` | Si quien recibe ya no administra esa suscripción. |
| `subscription_payment_failed` | quien administra | `{ subscriptionId }` | `{ kind: "billing", status }` | Si la suscripción ya no es suya. Solo se emite en Fase 2, desde el webhook `invoice.payment_failed`. Es un aviso de sistema (`actor: null`), sin mostrar «Alguien». |

- `actor` se hidrata como en los demás avisos (nombre visible y avatar firmado).
- **Rechazar no genera aviso** a quien administra. Cancelar una invitación tampoco: el aviso de la persona invitada pasa a `status: "canceled"` al leerlo.
- «Casi lleno» y «sin espacio» **no** son avisos en la base: se calculan en vivo en la pantalla y en la subida.
- En el frontend, `kind: "family_invitation"` con `status: "pending"` muestra **Aceptar** y **Rechazar** en la fila; `membership` y `billing` navegan a `/cuenta/membresia`.

### 2.5 Entitlements (sin romper lo actual)

- `FEATURE_KEYS` agrega `'storage_addons'`. `LIMIT_KEYS` no cambia.
- `PrismaEntitlementsProvider.getEntitlements`:
  - Da acceso con `status IN ('active', 'past_due')`. Hoy solo acepta `active`: sin este cambio, un cobro fallido dejaría la cuenta en 0 GB.
  - Suma a cada límite los complementos de la suscripción: `limits[limit_key] += addon.value * quantity`, aunque tengan `cancel_at_period_end` (se conservan hasta que cierre el periodo).
- `getUsage` no cambia: la bolsa compartida ya está.
- `PlanEntitlements.usageOf` y `assertWithin` no cambian. El bloqueo por espacio excedido es el mismo `PLAN_LIMIT_REACHED` que hoy.
- Nuevo método opcional en `EntitlementsProvider`: `getStorageBreakdown(accountId)` → bytes por cuenta de la suscripción (`GROUP BY memories.account_id`), para el desglose.

## 3. Endpoints

Todos bajo `/api/v1`, con `auth: true` + `account: true` salvo que se diga otra cosa. Módulos nuevos: `membership` (Fase 1) y `billing` (Fase 2). `billing` depende de una interfaz `PaymentGateway` (`shared/billing/`) con implementación `infra/stripe-payment-gateway.ts`; los services nunca importan Stripe, igual que `FileStorage`.

### 3.1 Fase 1 · desde la base

| Endpoint | Quién | Uso |
|---|---|---|
| `GET /membership` | cualquier integrante | Plan, espacio, desglose, lugares, integrantes, invitaciones, espacio extra y resumen de cobro. |
| `GET /membership/catalog` | cualquiera con sesión (`auth`) | Planes activos con límites, precios y funcionalidades, más el catálogo de espacio extra. Para el comparador. |
| `GET /membership/invitable-persons` | quien administra | Sus personas vinculadas, con su estado para el selector: `available`, `in_plan` o `invited`. |
| `POST /membership/invitations` | quien administra | Invita a una persona vinculada. Body `{ personId }`. |
| `DELETE /membership/invitations/:invitationId` | quien administra | Cancela una invitación pendiente. `204`. |
| `POST /membership/invitations/:invitationId/accept` | la persona invitada | Entra al plan. |
| `POST /membership/invitations/:invitationId/decline` | la persona invitada | Rechaza en silencio. `204`. |
| `DELETE /membership/members/:userId` | quien administra | Quita a un integrante. `204`. |
| `POST /membership/leave` | integrante que no administra | Sale del plan. `204`. |

**`GET /membership`:**

```json
{
  "role": "owner",
  "plan": {
    "key": "family",
    "name": "Familiar",
    "status": "active",
    "interval": "year",
    "currentPeriodEnd": "2027-01-12T00:00:00.000Z",
    "cancelAtPeriodEnd": false
  },
  "owner": { "userId": "uuid", "displayName": "Ana Ruiz", "avatarUrl": null },
  "storage": {
    "usedBytes": 66464014336,
    "limitBytes": 161061273600,
    "planBytes": 107374182400,
    "extraBytes": 53687091200,
    "byMember": [
      { "userId": "uuid", "displayName": "Ana Ruiz", "avatarUrl": null, "usedBytes": 36721970381, "isMe": true }
    ]
  },
  "seats": { "used": 3, "pending": 0, "max": 4 },
  "members": [
    { "userId": "uuid", "username": "diego.ruiz", "displayName": "Diego Ruiz", "avatarUrl": null, "role": "member", "joinedAt": "2026-02-03T00:00:00.000Z" }
  ],
  "invitations": [
    { "id": "uuid", "user": { "userId": "uuid", "displayName": "Pau Ruiz", "username": "pau.ruiz", "avatarUrl": null }, "sentAt": "2026-12-14T00:00:00.000Z" }
  ],
  "receivedInvitations": [],
  "addons": [
    { "id": "uuid", "addonKey": "storage_50gb", "name": "+50 GB", "bytes": 53687091200, "quantity": 1, "cancelAtPeriodEnd": false, "since": "2026-03-12T00:00:00.000Z" }
  ],
  "canAddStorage": true,
  "billing": null
}
```

| Campo | Regla |
|---|---|
| `role` | `owner` si la cuenta activa es `owner_account_id`; si no, `member`. |
| `storage.limitBytes` | `planBytes + extraBytes`. Es lo mismo que usa `assertWithin`. |
| `storage.byMember` | Una fila por cuenta cubierta, ordenadas de mayor a menor uso. Solo en planes de más de una cuenta; en los demás, `[]`. |
| `members` | Solo en planes de más de una cuenta. Lo ven todos los integrantes. |
| `invitations` | Pendientes enviadas. Solo para `owner`; para `member`, `[]`. `displayName` es el nombre que quien administra ve (su apodo de la persona). |
| `receivedInvitations` | Pendientes **recibidas** por quien mira: `[{ id, from: { userId, displayName, avatarUrl }, planName, sentAt, blockedReason }]`. `blockedReason` es `'none' \| 'paid_plan' \| 'other_family_plan'` (la pantalla muestra el aviso correspondiente antes de intentar aceptar). |
| `canAddStorage` | `true` si el plan tiene `storage_addons` **y** quien mira es `owner`. |
| `billing` | `null` en Fase 1. En Fase 2: `{ amountCents, currency, nextChargeAt, lines: [{ label, amountCents }], paymentMethod: { brand, last4, expMonth, expYear } \| null }`, leído de Stripe y solo para `owner`. |

**`POST /membership/invitations`** (en una transacción, con candado por suscripción para que dos invitaciones no se coman el último lugar):
- `403 NOT_SUBSCRIPTION_OWNER` si no administra.
- `403 FEATURE_NOT_IN_PLAN` si el plan tiene `accounts = 1`.
- `404 NOT_FOUND` si la persona no es de su cuenta.
- `409 PERSON_NOT_LINKED` si la persona no tiene cuenta vinculada.
- `409 ALREADY_IN_PLAN` si ese usuario ya está en el plan.
- `409 FAMILY_INVITATION_PENDING` si ya tiene una invitación pendiente a este plan.
- `403 PLAN_LIMIT_REACHED` (`limit: 'accounts'`) si `used + pending >= max`.
- Publica `family_invitation_received` a la persona invitada.
- Respuesta `201` con la invitación (misma forma que `invitations[]`).

**`DELETE /membership/invitations/:invitationId`:** `404 NOT_FOUND` si no es de su suscripción; `409 FAMILY_INVITATION_NOT_PENDING` si ya no está pendiente. No genera aviso.

**`POST /membership/invitations/:invitationId/accept`** (en una transacción):
- `404 NOT_FOUND` si no existe o no es para quien llama (`to_user_id`).
- `409 FAMILY_INVITATION_NOT_PENDING` si ya se aceptó, rechazó o canceló, o si la suscripción destino ya no está activa (`active`/`past_due`) o bajó a un plan de 1 cuenta.
- `409 HAS_PAID_PLAN` si la cuenta de quien acepta administra una suscripción de pago activa (`active` o `past_due`, plan distinto de `free`). La invitación sigue pendiente.
- `409 ALREADY_IN_ANOTHER_FAMILY` si su cuenta ya es integrante de otro plan Familiar: primero sale de ese.
- `403 PLAN_LIMIT_REACHED` si ya no hay lugar (no debería pasar, porque la invitación aparta uno).
- Mueve la fila de `subscription_accounts` de su cuenta a la suscripción Familiar y marca `canceled` su suscripción Gratis anterior (no se borra: `owner_account_id` es `RESTRICT`).
- Publica `family_invitation_accepted` a quien administra.
- Responde `GET /membership` ya con el plan nuevo.

**`POST /membership/invitations/:invitationId/decline`:** marca `declined`. **Sin aviso** a quien administra. `404` y `409` como en aceptar.

**`DELETE /membership/members/:userId` y `POST /membership/leave`:**
- `409 CANNOT_REMOVE_OWNER` si se intenta quitar a quien administra o si quien administra intenta salir (para dejar el plan, lo cancela).
- La cuenta vuelve sola a Gratis: reactiva su suscripción Gratis anterior (`status = active`) o crea una nueva, y mueve su fila de `subscription_accounts`. Nada de su contenido cambia.
- Quitar publica `family_member_removed` a la persona quitada; salir publica `family_member_left` a quien administra.

**Espacio extra en Fase 1:** sin endpoints de escritura. Se asigna a mano en la base (`subscription_addons`), igual que hoy se editan planes y límites. `GET /membership` ya lo muestra y `assertWithin` ya lo respeta.

### 3.2 Fase 2 · con Stripe

| Endpoint | Quién | Uso |
|---|---|---|
| `POST /billing/checkout` | quien administra | De Gratis a un plan de pago. Body `{ planKey, interval }`. Crea una Checkout Session y regresa `{ url }`. |
| `POST /billing/portal` | quien administra | Customer Portal. Body `{ flow?: 'payment_method' \| 'update_plan' \| 'cancel' }`. Regresa `{ url }`. |
| `GET /billing/invoices?limit=&cursor=` | quien administra | Facturas desde Stripe (no se guardan en la base): fecha, concepto, monto, estado, `hostedInvoiceUrl` y `pdfUrl`. |
| `POST /membership/addons/preview` | quien administra | Body `{ addonId, quantity }`. Pide a Stripe la factura de prueba (`invoices.createPreview` con `subscription_details.proration_date`) y regresa `{ dueTodayCents, nextChargeAt, nextTotalCents, currency, lines }`. |
| `POST /membership/addons` | quien administra | Body `{ addonId, quantity, previewProrationDate }`. Agrega o acumula el item con `proration_behavior: 'always_invoice'` y `payment_behavior: 'error_if_incomplete'`. Regresa `{ status: 'added' }` o `{ status: 'requires_action', url }` si el banco pide 3D Secure. |
| `DELETE /membership/addons/:subscriptionAddonId` | quien administra | Quita al final del periodo: `cancel_at_period_end = true` y un cambio programado en Stripe. `204`. |
| `POST /membership/addons/:subscriptionAddonId/keep` | quien administra | Deshace el quitar mientras no termine el periodo. `204`. |
| `POST /billing/webhook` | Stripe (sin `auth`) | Firma con `STRIPE_WEBHOOK_SECRET`. |

**Reglas comunes:**
- Agregar espacio: `403 FEATURE_NOT_IN_PLAN` (`storage_addons`) en Gratis; `404 NOT_FOUND` si el complemento no existe o `active = false`.
- **Prorrateo:** el `previewProrationDate` que regresa el preview se manda al confirmar, para que lo cobrado sea exactamente lo que se mostró.
- **Cambiar entre planes de pago** (Personal ↔ Familiar, mensual ↔ anual) va por el portal con `flow: 'update_plan'`. Al subir se prorratea hoy; al bajar aplica al final del periodo. Configurarlo así en el portal de Stripe.
- **Webhooks firmados = única fuente de verdad.** Ningún endpoint de regreso (`?pago=listo`, `?espacio=confirmar`) ni la respuesta de `POST /membership/addons` cambia el plan o los complementos en la base: solo el webhook. `POST /membership/addons` regresa el resultado del cobro para la interfaz (`added`, `requires_action`), pero la fila de `subscription_addons` la escribe el webhook. La pantalla vuelve a leer `GET /membership` hasta ver el cambio.
- **Webhook**, idempotente mediante tabla `stripe_events (id TEXT PRIMARY KEY, processed_at TIMESTAMPTZ)` (se crea en la migración de Fase 2 con RLS activado) por `event.id`; los demás eventos se ignoran:
  - `checkout.session.completed`: liga `stripe_customer_id` y `stripe_subscription_id`.
  - `customer.subscription.created` / `updated` / `deleted`: copia plan (por `stripe_price_id`), `status`, `billing_interval`, periodo, `cancel_at_period_end` e items → `subscription_addons`.
  - `invoice.paid` / `invoice.payment_failed`: actualiza `status`. `invoice.payment_failed` publica `subscription_payment_failed` a quien administra (uno por factura).
  - Al cerrar un periodo con bajada de plan o cancelación: plan a `free`, se cancelan todas las `family_invitations` pendientes de esa suscripción y, si deja de ser Familiar, regresa las demás cuentas a Gratis (como `leave`).
  - Por cada evento se lee la suscripción completa de Stripe (`subscriptions.retrieve`), no solo el payload: los eventos pueden llegar desordenados.
- **Cuerpo crudo:** el webhook necesita el body sin parsear para validar la firma. Es la única ruta montada fuera de `defineRoute` (con `express.raw` en `app.ts`), y se documenta en `ARQUITECTURA.md` como excepción. Por decidir (ver Supuestos).
- Sin variables de Stripe configuradas, los endpoints de Fase 2 responden `503 BILLING_UNAVAILABLE` y la pantalla oculta esas acciones.

## 4. Errores nuevos

```ts
NOT_SUBSCRIPTION_OWNER: defineError({ status: 403, message: () => 'Only the person who manages this plan can do this.' }),
ALREADY_IN_PLAN: defineError({ status: 409, message: () => 'This person is already in your plan.' }),
ALREADY_IN_ANOTHER_FAMILY: defineError({ status: 409, message: () => 'Leave your current family plan before joining another one.' }),
PERSON_NOT_LINKED: defineError({ status: 409, message: () => 'This person does not have a Dandays account linked to you yet.' }),
FAMILY_INVITATION_PENDING: defineError({ status: 409, message: () => 'This person already has a pending invitation to your plan.' }),
FAMILY_INVITATION_NOT_PENDING: defineError({ status: 409, message: () => 'This invitation is no longer available.' }),
HAS_PAID_PLAN: defineError({ status: 409, message: () => 'Cancel your current paid plan before joining another one.' }),
CANNOT_REMOVE_OWNER: defineError({ status: 409, message: () => 'The person who manages the plan cannot be removed from it.' }),
BILLING_UNAVAILABLE: defineError({ status: 503, message: () => 'Payments are not available right now. Try again later.' }),
PAYMENT_FAILED: defineError({ status: 402, message: () => 'Your card was declined. Nothing was charged.' }),
```

Se reutilizan `FEATURE_NOT_IN_PLAN`, `PLAN_LIMIT_REACHED`, `NOT_FOUND`, `VALIDATION_ERROR` y `UNAUTHORIZED`.

## 5. Fases sin rediseñar

| Pieza de la pantalla | Fase 1 (base) | Fase 2 (Stripe) |
|---|---|---|
| Plan actual, estado, fechas | Plan y estado; fechas nulas → «Sin fecha de vencimiento» | Fechas, «Se cancela», `past_due` |
| Espacio, bolsa y desglose | Completo | Igual |
| Espacio extra | Lista (asignada en la base); «Agregar espacio» deshabilitado con «Próximamente» | Agregar, quitar, mantener, prorrateo |
| Tu familia | Completo (invitar, cancelar, aceptar, rechazar, quitar, salir) y sus avisos | Igual |
| Comparador de planes | Planes y precios de la base; botones «Próximamente» | Checkout y portal |
| Pagos y facturación | Tarjeta vacía: «Los pagos llegan pronto» | Monto, desglose, tarjeta y portal |
| Facturas | Oculta | Lista desde Stripe |

## 6. Pruebas sugeridas

- Entitlements: límite = plan + complementos × cantidad; `cancel_at_period_end` sigue contando; `past_due` da acceso; `canceled` no; bolsa compartida con 3 cuentas.
- `GET /membership`: `owner` vs `member` (invitaciones y `billing` solo para `owner`); `byMember` sin datos de contenido; Gratis sin `members`.
- Invitaciones: persona de otra cuenta (404); sin vincular (`PERSON_NOT_LINKED`); sin lugares; duplicada; ya integrante; plan de 1 cuenta; dos invitaciones simultáneas por el último lugar; aceptar quien no es el invitado (404); `HAS_PAID_PLAN` deja la invitación pendiente; transacción que mueve `subscription_accounts` y cancela la Gratis anterior.
- Avisos: aceptar avisa a quien administra; rechazar y cancelar no avisan; quitar avisa a la persona quitada; salir avisa a quien administra; la invitación cancelada se lee como `status: "canceled"`; `family_invitation_accepted` degrada a `unavailable` si ya no administra.
- Quitar y salir: vuelve a Gratis; no se puede quitar a quien administra; con más de 1 GB, las subidas responden `PLAN_LIMIT_REACHED` y no se borra nada.
- Fase 2 (con `PaymentGateway` falso): Gratis no puede agregar espacio; preview y confirmación usan la misma fecha de prorrateo; `requires_action`; firma inválida → `400` sin cambios; webhook idempotente y fuera de orden; solo el webhook escribe plan y complementos; `invoice.payment_failed` avisa una vez; bajar de Familiar regresa a las demás cuentas a Gratis.
- Regenerar `openapi.json` y `schema.d.ts`.

## 7. Supuestos por confirmar

Ver la lista al final de `docs/pantallas/MEMBRESIA.md`.
