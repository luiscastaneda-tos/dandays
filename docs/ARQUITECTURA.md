# Arquitectura

Guía esencial de cómo está construido el proyecto y cómo se trabaja en él.

## Stack

| Capa | Tecnología |
|------|------------|
| Frontend | Next.js (App Router) + TypeScript |
| Backend | Node.js + Express 5 + TypeScript |
| Base de datos | PostgreSQL en Supabase, vía Prisma (JSONB para datos flexibles) |
| Archivos | Supabase Storage ahora, S3 después, detrás de una interfaz |
| Autenticación | Supabase Auth |
| Validación | Zod |
| Correo (solo invitaciones) | Resend, detrás de la interfaz `EmailSender` (`ResendEmailSender`) |
| Pagos y suscripciones | Stripe, detrás de la interfaz `PaymentGateway` (`StripePaymentGateway`) |
| Testing | Vitest |
| Despliegue | Vercel (front y back como dos proyectos del mismo repo) |
| Paquetes | npm |

## Repositorio

Un solo repositorio git con dos carpetas independientes:

```
/
├── frontend/   proyecto de Vercel con Root Directory = frontend
├── backend/    proyecto de Vercel con Root Directory = backend
└── docs/
```

Cada carpeta tiene su propio `package.json` y se despliega por separado.

## Backend

### Convenciones

- Código, rutas y mensajes de la API en **inglés**.
- API **REST** versionada: `/api/v1/...`.
- El backend compila a **CommonJS**; en el código se usa `import`/`export` sin extensiones.

### Errores

- Todos los errores esperados viven en un **catálogo tipado** (`shared/errors`): cada código define su status y su mensaje para el usuario, que dice **qué pasó y qué puede hacer**. `AppError` solo acepta códigos del catálogo, con sus parámetros tipados.
- Los errores se reutilizan entre módulos (`FORBIDDEN`, `PLAN_LIMIT_REACHED`…); un módulo que necesita uno nuevo lo agrega al catálogo.
- Un único middleware de errores responde siempre con la misma forma:

```json
{
  "error": {
    "code": "PLAN_LIMIT_REACHED",
    "message": "You used the 1 GB of storage in your plan. Upgrade your plan or delete files to continue.",
    "details": { "limit": "storage_bytes", "used": 1073741824, "max": 1073741824 },
    "requestId": "..."
  }
}
```

- `details` es opcional: solo aparece en los códigos que lo definen en el catálogo (por ejemplo los campos inválidos de `VALIDATION_ERROR`).
- La entrada inválida de una request se convierte en `VALIDATION_ERROR` dentro de `defineRoute`. Cualquier otro error inesperado, incluido un `ZodError` que se escape del código, responde `INTERNAL_ERROR` con un mensaje genérico; el detalle completo (stack incluido) se imprime en consola como JSON y queda en los logs de Vercel.
- Cada request tiene un `requestId` para cruzar lo que ve el usuario con el log. Si el cliente manda el header `x-request-id` (válido) se reutiliza; si no, se genera uno. Siempre se devuelve en el header `x-request-id` de la respuesta y en el cuerpo de los errores.

### Módulos (estilo NestJS, sin framework)

Cada funcionalidad del negocio es un módulo autocontenido:

```
backend/
├── prisma/              schema.prisma y migraciones
├── scripts/             tareas de desarrollo (generate-openapi.ts)
├── eslint-rules/        reglas propias del linter
└── src/
    ├── server.ts            arranque local (app.listen)
    ├── app.ts               crea la app de Express y monta los módulos
    ├── config/              variables de entorno validadas con Zod y nombres de buckets (storage.ts)
    ├── types/               extensiones de tipos (req.auth, req.requestId)
    ├── generated/           cliente de Prisma generado (no se edita ni se sube a git)
    ├── infra/               clientes y adaptadores concretos (prisma, prisma-access-resolver, prisma-access-summary, prisma-account-resolver, prisma-entitlements-provider, prisma-folder-covers, prisma-viewer-identity-resolver, supabase-file-storage, resend-email-sender, stripe-payment-gateway)
    ├── shared/              piezas transversales reutilizables
    │   ├── access/          AccessResolver y reglas compartidas de permisos heredados (access-policy.ts, access-resolver.ts)
    │   ├── auth/            verificación JWT con JWKS y contexto de cuenta (extractBearerToken, verifyAccessToken, requireAuth, getAuth, AccountResolver, createRequireAccount, getAccountId)
    │   ├── billing/         interfaz PaymentGateway y tipos de facturación/webhooks (payment-gateway.ts)
    │   ├── crypto/          normalización y hash HMAC-SHA256 de correos (EmailHasher)
    │   ├── email/           interfaz EmailSender
    │   ├── entitlements/    funcionalidades y límites por plan (PlanEntitlements, assertWithin, usageOf, requireFeature)
    │   ├── errors/          catálogo tipado de errores (ERROR_CATALOG), AppError y middleware de errores
    │   ├── format/          formatos compartidos (formatBytes, calendar-date.ts)
    │   ├── http/            requestId y validación interna usada por defineRoute
    │   │   └── contract/    defineRoute, montaje de rutas y documento OpenAPI
    │   ├── logger/          logger JSON
    │   ├── notifications/   contrato NotificationsPublisher y eventos tipados
    │   ├── persons/         reglas compartidas de personas (computeTheirLabel, ViewerIdentityResolver)
    │   ├── storage/         interfaz FileStorage (upload, batch read, stat, delete), reglas de avatares (avatar.ts) y reglas de archivos de recuerdos (media-rules.ts)
    │   ├── validation/      reglas compartidas de validación (usernameSchema)
    │   └── cache/           contrato de caché (sin implementar todavía)
    └── modules/
        ├── health/          estado del servicio
        ├── me/              perfil del usuario autenticado, onboarding, email_hash, privacidad (`GET/PATCH /me/privacy`), disponibilidad de username y subida de avatar
        ├── tags/            etiquetas de la cuenta (en minúsculas, con conteo de personas)
        ├── persons/         personas de la cuenta (CRUD, filtros, cumpleaños opcional, próximos cumpleaños `GET /persons/birthdays`, vista de red `GET /persons/graph`, avatar y estado de vinculación)
        ├── link-requests/   solicitudes de vínculo (enviar con respeto a `LINK_REQUESTS_PAUSED`, atómico agregar+vincular, cancelar, detalle, aceptar y rechazar)
        ├── email-invitations/ invitaciones neutras por correo vía Resend con anti-spam por hash
        ├── notifications/   buzón global de avisos por usuario, conteo de no leídos y lectura
        ├── users/           búsqueda de usuarios de Dandays respetando `discoverable_by` (nombre/prefijo o usuario exacto, con excepción para vínculos/pendientes) y exponiendo `acceptsRequests`
        ├── folders/         ramas jerárquicas (hasta 10 niveles), portadas manuales/automáticas, mover y borrado con validación de vacío
        ├── memories/        recuerdos con fecha, lugar, menciones de personas, portada, aportaciones, años de línea de tiempo, recuerdos por persona y «Un día como hoy» (`GET /memories/on-this-day`)
        ├── media/           subida directa por lotes al bucket `memories` con validación de cuota `storage_bytes`, `complete` verificando `stat` y borrado
        ├── comments/        comentarios en recuerdos y fotos (sin edición, borrado por autor o dueño)
        ├── reactions/       me gusta idempotente en recuerdos y fotos y listado paginado de quién dio me gusta
        ├── access/          permisos compartidos en ramas y recuerdos (`GET/PUT .../access`), herencia y emisión de avisos al guardar
        ├── shared/          compartidos conmigo agrupados por dueño (`GET /shared`, `GET /shared/:ownerUserId`)
        ├── search/          búsqueda unificada de ramas y recuerdos propios y compartidos (`GET /search`) sin acentos/mayúsculas y menciones solo en propios
        ├── membership/      plan actual, bolsa compartida de espacio con desglose por integrante, catálogo de planes/complementos e invitaciones/integrantes del plan Familiar (`GET /membership`, `GET /membership/catalog`, `GET /membership/invitable-persons`, `POST/DELETE /membership/invitations`, `POST /membership/invitations/:id/accept|decline`, `DELETE /membership/members/:userId`, `POST /membership/leave`)
        ├── billing/         pasarela de pagos detrás de `PaymentGateway` + patrón repository (`BillingRepository`): Checkout, Customer Portal, facturas, preview/compra/baja programada/mantener complementos de espacio y webhook idempotente con `stripe_events` (`POST /billing/checkout`, `POST /billing/portal`, `GET /billing/invoices`, `POST /membership/addons/preview`, `POST /membership/addons`, `DELETE /membership/addons/:id`, `POST /membership/addons/:id/keep`, `POST /billing/webhook`)
        └── <modulo>/
            ├── <modulo>.module.ts        arma las dependencias del módulo
            ├── <modulo>.routes.ts        endpoints declarados con defineRoute
            ├── <modulo>.controller.ts    traduce la entrada validada a llamadas al service
            ├── <modulo>.service.ts       reglas de negocio y tipos de dominio
            ├── <modulo>.repository.ts    interfaz del repositorio
            ├── <modulo>.schemas.ts       esquemas Zod: el contrato de la API
            └── repositories/
                └── prisma-<modulo>.repository.ts
```

### Piezas compartidas ya disponibles (reutilizar, no reimplementar)

- **Contrato y rutas (`shared/http/contract/define-route.ts`):** `defineRoute` valida `params`, `query`, `body` y `response`, aplica `auth: true` y `guards`, y registra la ruta en OpenAPI.
- **Errores (`shared/errors/`):** lanzar siempre `new AppError('<CODIGO>', params)` usando códigos de `ERROR_CATALOG`. Si un módulo necesita un código nuevo, se agrega al catálogo.
- **Auth y cuenta (`shared/auth/`):** `auth: true` en `defineRoute` monta `requireAuth` y entrega `auth: { userId, email }`. Sumar `account: true` monta además `requireAccount` (resuelve `accountId` desde `PrismaAccountResolver` o responde `404 ONBOARDING_REQUIRED`) y entrega `accountId` directo al handler. Los endpoints `DELETE` soportan `response: { status: 204, description }`.
- **Storage (`shared/storage/` + `infra/supabase-file-storage.ts`):** inyectar `FileStorage` por constructor en el service (nunca importar Supabase directo desde un módulo). Las constantes, prefijos (`users/<userId>/`, `persons/<accountId>/`), validación de rutas/tamaño y schemas de avatares viven en `shared/storage/avatar.ts` y `shared/storage/avatar.schemas.ts`.
- **Límites y planes (`shared/entitlements/plan-entitlements.ts`):** usar `plan.assertWithin(accountId, 'storage_bytes', sizeBytes)` antes de reservar espacio, `plan.usageOf(accountId, 'storage_bytes')` para consultar uso/máximo y `requireFeature(...)` como guard de funcionalidades.
- **Validaciones y formatos (`shared/validation/`, `shared/format/`):** `usernameSchema` y `formatBytes`.

Reglas:
- El **controller** no conoce la base de datos; el **service** no conoce Express.
- El **service** depende de la **interfaz** del repositorio, nunca de Prisma.
- El **service** declara sus propios tipos de dominio y no importa `<modulo>.schemas.ts`: el dominio no depende del contrato HTTP. Los schemas solo validan entrada y salida.
- Solo `repositories/` (y `src/infra`) tocan Prisma; controller, service, interfaz de repositorio, routes y schemas no pueden importarlo.
- Un módulo no importa archivos internos de otro módulo. Solo puede importar **con `import type`** el `<otro>.service` para tipar una dependencia; la instancia la recibe en `create<Modulo>Module` y la conecta `app.ts`.
- Estas reglas se hacen cumplir con el linter, no solo con este documento.

### Contrato de la API (OpenAPI)

Todo endpoint se declara con `defineRoute`; los módulos no pueden importar Express, así que no hay otra forma de crear uno.

- **Única excepción documentada:** `POST /api/v1/billing/webhook` se monta directamente en `src/app.ts` con `express.raw({ type: 'application/json' })` **antes** de `express.json()` porque Stripe exige el cuerpo crudo (`Buffer`) sin parsear para verificar la firma criptográfica `stripe-signature` (compatible con local, Vercel serverless y Railway). Además, el linter restringe las importaciones de `stripe` únicamente a `src/infra/`.

```ts
defineRoute({
  method: 'post',
  path: '/memories/:memoryId/comments',
  summary: 'Add a comment',
  tags: ['comments'],
  auth: true,
  request: { params: z.object({ memoryId: z.uuid() }), body: createCommentSchema },
  response: { status: 201, description: 'The created comment.', schema: commentSchema },
  errors: ['FORBIDDEN'],
  handler: ({ params, body, auth }) => controller.create(auth.userId, params.memoryId, body),
})
```

- La entrada llega validada y tipada; la respuesta se valida contra su schema y los campos no declarados se descartan.
- Los schemas Zod generan el documento OpenAPI: `GET /api/v1/openapi.json` y la documentación navegable en `GET /api/v1/docs`. En producción (`NODE_ENV=production`) ninguna de las dos rutas se monta.
- `npm run openapi:generate` escribe `backend/openapi.json`, que se sube a git como contrato. El frontend genera sus tipos a partir de él.

### Inyección de dependencias manual

Cada `<modulo>.module.ts` crea sus piezas y las conecta:

```ts
export function createPostsModule(deps: { prisma: PrismaClient }) {
  const repository = new PrismaPostsRepository(deps.prisma)
  const service = new PostsService(repository)
  const controller = new PostsController(service)
  return { routes: createPostsRoutes(controller), service }
}
```

`app.ts` es el único lugar que llama a todos los `create*Module`. Para cambiar de base de datos se cambia una línea ahí o en el módulo.

### Base de datos

- Todo vive en PostgreSQL. Lo que tiene forma libre (configuraciones, datos extra) va en columnas JSONB.
- La base es un detalle de infraestructura escondido detrás del repositorio: si un módulo algún día necesita otra base (por ejemplo MongoDB), se cambia su repositorio, no la app.

### Archivos (fotos)

- Interfaz `FileStorage` (URL firmada de subida, URLs firmadas de lectura en batch y borrado). Implementación con Supabase Storage para pruebas; AWS S3 en producción después, sin tocar services.
- Las subidas van **directo del navegador al storage** con URLs firmadas que genera el backend. El backend nunca recibe el archivo: Vercel limita el body de una función a ~4.5 MB y así se ahorra tiempo de ejecución.
- La base **solo guarda la ruta relativa** (`avatar_path` / `storage_key`), tamaño y dueño — nunca URLs firmadas (caducan y atarían los datos al dominio del proveedor). Al migrar a S3 se copian los objetos conservando las rutas y se cambia solo el adaptador de `FileStorage`.
- Implementado para avatares y listados:
  - Firma en batch en listados (`createSignedReadUrls`, deduplicando rutas) y degradación de fallos transitorios de lectura de Storage a `null` con `logger.warn` en lugar de devolver 500.
  - Prefijos explícitos por entidad (`users/<userId>/<uuid>.<ext>` y `persons/<accountId>/<uuid>.<ext>`), borrado best-effort de objetos reemplazados/eliminados (`delete`) y TTL de 6 horas (`AVATAR_READ_URL_TTL_SECONDS`).
  - En frontend (`lib/avatar-upload.ts` y `Avatar.tsx`): redimensionado/compresión en el navegador antes de subir (máx. 512×512 en WebP/JPEG) y fallback automático a iniciales con `onError` si una URL expira o falla.
- Para fases posteriores: thumbnails de recuerdos (`media`) en backend/worker, cron de limpieza de archivos `pending` abandonados, y CloudFront Signed Cookies / URLs cuantizadas al migrar a AWS.

### Caché (planeado, no implementado)

Cuando exista un servidor persistente, la caché se agrega como un repositorio que envuelve a otro, sin tocar services:

```ts
class CachedPostsRepository implements PostsRepository {
  constructor(private inner: PostsRepository, private cache: CacheStore) {}
}
```

Hoy no se implementa porque en serverless la memoria no persiste entre invocaciones.

### Autenticación

1. El frontend inicia sesión con `supabase-js` y obtiene un `access_token`.
2. Lo manda al backend en `Authorization: Bearer <token>`.
3. Un middleware lo verifica con las llaves públicas de Supabase y deja el usuario en la request.

Prisma se conecta directo a Postgres con el usuario dueño, que no está sujeto a RLS: **toda la autorización vive en el backend**. Aun así, todas las tablas tienen RLS activado y sin políticas, para que nadie pueda leerlas ni escribirlas por la API pública de Supabase con la llave `anon`.

### Permisos por membresía (funcionalidades y límites)

- Un **plan** otorga **funcionalidades** (sí/no) y **límites** (números). No existe "ilimitado": un límite que el plan no define vale 0.
- Se guardan en la base de datos; cambiar un plan no requiere cambiar código.
- `EntitlementsProvider` trabaja por **cuenta** (`accountId`), no por usuario. El código nunca pregunta por el nombre del plan.
- **Límites: se revisan dentro del service**, que es quien conoce el recurso, su cuenta dueña y la cantidad nueva. No son guards:

```ts
await this.plan.assertWithin(memory.accountId, 'storage_bytes', file.sizeBytes)
```

  `assertWithin` compara uso actual + cantidad nueva contra el máximo efectivo del plan y lanza `PLAN_LIMIT_REACHED` (con `details: { limit, used, max }`). En `PrismaEntitlementsProvider`, las suscripciones en estado `active` o `past_due` conservan sus límites y funcionalidades (`storage_addons`), el límite efectivo suma `plan_limits.value + Σ(addons.value × quantity)` de `subscription_addons`, y el uso de almacenamiento suma los archivos `ready` y `pending` de todas las cuentas cubiertas por la suscripción (bolsa compartida en el plan Familiar).
- **Funcionalidades**: pueden revisarse como guard, que resuelve la cuenta del usuario autenticado:

```ts
defineRoute({ ..., guards: [requireFeature(plan, accounts, 'export_pdf')] })
```

- Lo que cualquiera puede hacer no lleva ningún chequeo.
- Al inicio todos los usuarios tienen el plan gratuito.
- Mientras no exista pantalla de admin, planes y límites se editan directo en la base (editor de tablas de Supabase).
- Pagos, facturas, complementos y cancelaciones con Stripe detrás de `PaymentGateway` (`StripePaymentGateway`): solo los webhooks firmados actualizan planes y complementos en Postgres (`stripe_events` garantiza idempotencia dentro de la misma transacción, a prueba de reintentos y timeouts serverless). Sin `STRIPE_SECRET_KEY`, el backend responde `503 BILLING_UNAVAILABLE` y la app degrada limpio.

### Restricciones de Vercel serverless

- Sin estado en memoria entre peticiones (por eso no hay caché todavía).
- El cliente de Prisma se crea una vez por proceso y se reutiliza.
- El body de una petición tiene un límite de ~4.5 MB (por eso los archivos van directo al storage).
- Postgres se conecta por el pooler de Supabase.
- Sin tareas largas en segundo plano ni websockets.

Cuando el MVP se mueva a un servidor persistente (EC2 o similar), estas restricciones se levantan.

### Entornos

- Desarrollo usa un proyecto de Supabase de pruebas; no hay Postgres local.
- Las variables van en `backend/.env` (no se sube a git). `backend/.env.example` lista los nombres con valores de ejemplo, sin secretos.
- Las credenciales de producción solo viven en Vercel.

## Calidad

Ver [PIRAMIDE.md](PIRAMIDE.md).
