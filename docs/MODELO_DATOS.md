# Modelo de datos

Para verlo como gráfico: pega cada bloque en https://mermaid.live, o abre este archivo con la vista previa de Markdown de VS Code (extensión "Markdown Preview Mermaid Support"). Los nombres de tablas van en inglés porque son código.

Es un solo modelo dividido en dos diagramas para que sea legible; `accounts` y `users` son las mismas tablas en ambos. El schema real está en `backend/prisma/schema.prisma`; si difiere de este documento, gana el schema. Todas las tablas llevan además `created_at` y, las que se editan, `updated_at`.

## 1. Cuentas y membresías

```mermaid
erDiagram
    users {
        uuid id PK "mismo id que en Supabase Auth"
        string username UK "unico, minusculas"
        string display_name
        string avatar_path
        string email_hash "HMAC-SHA256 del correo normalizado"
        enum discoverable_by "name_or_username, username_only"
        bool accepts_link_requests "true = recibe solicitudes"
        bool show_network "true = muestra vinculos en red ajena"
    }
    accounts {
        uuid id PK
        enum type "personal (business a futuro)"
        string name
    }
    account_members {
        uuid account_id PK,FK
        uuid user_id PK,FK
        enum role "owner (admin a futuro)"
    }
    plans {
        uuid id PK
        string key "free, personal, family"
        string name
    }
    plan_limits {
        uuid plan_id PK,FK
        string limit_key PK "storage_bytes, accounts"
        bigint value
    }
    plan_features {
        uuid plan_id PK,FK
        string feature_key PK
    }
    subscriptions {
        uuid id PK
        uuid plan_id FK
        uuid owner_account_id FK "quien la administra y paga"
        enum status "active, past_due, canceled"
        enum billing_interval "month, year (null en Gratis)"
        timestamp current_period_end "null en Gratis"
        bool cancel_at_period_end "false por defecto"
        string stripe_customer_id UK "Fase 2"
        string stripe_subscription_id UK "Fase 2"
    }
    subscription_accounts {
        uuid account_id PK,FK "una suscripcion por cuenta"
        uuid subscription_id FK
    }
    addons {
        uuid id PK
        string key UK "storage_20gb, storage_50gb, storage_100gb"
        string name
        string limit_key "storage_bytes"
        bigint value "tamano por bloque"
        bool active "false retira del catalogo sin afectar actuales"
    }
    prices {
        uuid id PK
        uuid plan_id FK "uno de plan_id o addon_id"
        uuid addon_id FK "uno de plan_id o addon_id"
        enum interval "month, year"
        int amount_cents
        string currency "MXN"
        string stripe_price_id UK "Fase 2"
        bool active
    }
    subscription_addons {
        uuid id PK
        uuid subscription_id FK
        uuid addon_id FK
        int quantity "cantidad de bloques activos"
        string stripe_item_id UK "Fase 2"
        bool cancel_at_period_end
    }
    family_invitations {
        uuid id PK
        uuid subscription_id FK
        uuid invited_by_user_id FK
        uuid invitee_user_id FK "persona vinculada con cuenta"
        enum status "pending, accepted, declined, canceled"
    }
    stripe_events {
        string id PK "event.id o invoice_payment_failed:<invoiceId>"
        timestamp processed_at
    }

    users ||--o{ account_members : "pertenece a"
    accounts ||--|{ account_members : "tiene"
    plans ||--o{ plan_limits : "define"
    plans ||--o{ plan_features : "incluye"
    plans ||--o{ subscriptions : "se contrata en"
    plans ||--o{ prices : "tiene precios"
    addons ||--o{ prices : "tiene precios"
    subscriptions ||--|{ subscription_accounts : "cubre"
    subscriptions ||--o{ subscription_addons : "suma espacio"
    addons ||--o{ subscription_addons : "agrega"
    subscriptions ||--o{ family_invitations : "invita a"
    users ||--o{ family_invitations : "envia/recibe"
    accounts ||--|| subscription_accounts : "esta en"
```

## 2. Contenido, personas y permisos

```mermaid
erDiagram
    accounts {
        uuid id PK
    }
    users {
        uuid id PK
    }
    folders {
        uuid id PK
        uuid account_id FK
        uuid parent_id FK "null = raiz; misma cuenta"
        string name
        bool inherits_access "false = deja de heredar"
        uuid cover_media_id FK "null = auto o portada independiente"
        string cover_storage_key "portada independiente (excluyente con cover_media_id)"
    }
    memories {
        uuid id PK
        uuid account_id FK "dueno: se le cobra el espacio"
        uuid folder_id FK "carpeta de la misma cuenta"
        string title
        text description
        date happened_at
        varchar place "opcional, max 200"
        text_array emotions "hasta 5 del catalogo de 50 emociones"
        jsonb extra
        uuid cover_media_id FK "null = auto o portada independiente"
        string cover_storage_key "portada independiente (excluyente con cover_media_id)"
        uuid created_by_user_id FK
    }
    media {
        uuid id PK
        uuid memory_id FK
        uuid uploaded_by_user_id FK
        enum kind "photo, audio, video"
        string storage_key
        bigint size_bytes
        enum status "pending, ready"
    }
    persons {
        uuid id PK
        uuid account_id FK "de quien es este registro"
        varchar full_name "opcional, max 80"
        string nickname "opcional; requiere nickname o full_name si no esta vinculada"
        string relationship "opcional: tia, mama"
        date birthday "opcional"
        enum life_status "unknown (default), alive, deceased"
        varchar phone "opcional, max 30"
        varchar email "opcional, max 254"
        string avatar_path "opcional"
        uuid linked_user_id FK "null = sin cuenta"
    }
    tags {
        uuid id PK
        uuid account_id FK
        string name "amigo, futbol"
    }
    person_tags {
        uuid person_id PK,FK
        uuid tag_id PK,FK
        uuid account_id "persona y etiqueta de esta cuenta"
    }
    mentions {
        uuid id PK
        uuid memory_id FK
        uuid media_id FK "null = en todo el recuerdo"
        uuid person_id FK
    }
    comments {
        uuid id PK
        uuid memory_id FK
        uuid media_id FK "null = sobre el recuerdo"
        uuid author_user_id FK
        text body
    }
    reactions {
        uuid id PK
        uuid memory_id FK
        uuid media_id FK "null = sobre el recuerdo"
        uuid user_id FK
        enum kind "like, love, haha, sad, wow"
    }
    access_grants {
        uuid id PK
        uuid account_id FK "cuenta duena del recurso"
        uuid folder_id FK "uno de los dos"
        uuid memory_id FK "uno de los dos"
        uuid person_id FK "uno de los dos"
        uuid tag_id FK "uno de los dos"
        enum level "comment, contribute"
        uuid granted_by_user_id FK
    }
    person_link_requests {
        uuid id PK
        uuid from_user_id FK
        uuid from_account_id FK
        uuid person_id FK "misma cuenta que from_account_id"
        uuid to_user_id FK "distinto de from_user_id"
        enum status "pending, accepted, declined, canceled"
    }
    email_invitations {
        uuid id PK
        uuid from_user_id FK
        uuid from_account_id FK
        string to_email_hash "HMAC-SHA256 sin PII en texto claro"
    }
    notifications {
        uuid id PK
        uuid user_id FK "buzon global por usuario"
        enum type "invitation_*, folder_shared, memory_*, family_*, subscription_payment_failed"
        jsonb payload
        timestamp read_at
    }

    accounts ||--o{ folders : "posee"
    folders |o--o{ folders : "contiene"
    folders ||--o{ memories : "contiene"
    accounts ||--o{ memories : "posee"
    memories ||--o{ media : "tiene"
    media |o--o{ folders : "portada de"
    media |o--o| memories : "portada de"
    users ||--o{ media : "sube"
    accounts ||--o{ persons : "registra"
    users |o--o{ persons : "cubre"
    accounts ||--o{ tags : "define"
    persons ||--o{ person_tags : ""
    tags ||--o{ person_tags : ""
    memories ||--o{ mentions : ""
    persons ||--o{ mentions : "aparece en"
    memories ||--o{ comments : ""
    memories ||--o{ reactions : ""
    accounts ||--o{ access_grants : "otorga"
    folders ||--o{ access_grants : ""
    memories ||--o{ access_grants : ""
    persons ||--o{ access_grants : "recibe"
    tags ||--o{ access_grants : "recibe"
    users ||--o{ notifications : "recibe"
    users ||--o{ person_link_requests : "envia/recibe"
    persons ||--o{ person_link_requests : "vincula"
    accounts ||--o{ email_invitations : "envia"
```

## Cómo se lee

**Cuentas.** Al registrarte se crea tu usuario, una cuenta personal donde eres `owner` y una suscripción al plan gratuito. Todo el contenido pertenece a la **cuenta**, no al usuario. Las cuentas empresariales serán otra `type`, con varios miembros y roles.

**Membresías.**
- `plans` + `plan_limits` + `plan_features` guardan los planes: Gratis (1 GB, 1 cuenta), Personal (20 GB, 1 cuenta, `storage_addons`), Familiar (100 GB, 4 cuentas, `storage_addons`). Se editan en la base, sin tocar código.
- `addons` guarda los bloques de espacio extra (+20 GB, +50 GB, +100 GB) editables en la base (`active = false` retira del catálogo sin tocar a quienes ya lo tienen). `subscription_addons` suma `addons.value * quantity` al límite efectivo de la suscripción (solo en planes con `storage_addons` y estado `active` o `past_due`).
- `prices` guarda precios mensuales/anuales por plan o por complemento (listo para Fase 2 con Stripe).
- `family_invitations` gestiona las invitaciones al plan Familiar 100% dentro de la app (solo a personas vinculadas con cuenta, sin vencimiento y apartando un lugar mientras están `pending`).
- No existe "ilimitado": si un plan no tiene fila para un límite, el límite vale 0.
- Una `subscription` cubre una o varias cuentas. En la Familiar, cada familiar conserva su propia cuenta y todas comparten la bolsa (plan + espacio extra).
- Agregar un límite nuevo (por ejemplo minutos de IA) es agregar filas en `plan_limits`.
- **Uso de almacenamiento:** no se guarda en una tabla, se calcula sumando `media.size_bytes` (status `ready` y `pending`) de los recuerdos de todas las cuentas cubiertas por la suscripción. Uso por cuenta = la suma de sus recuerdos; uso de la suscripción = la suma de sus cuentas. Las fotos de perfil no cuentan.

**Personas.**
- Una persona es tu registro de alguien: tu apodo, tu foto, tu parentesco y tus etiquetas.
- Tu "ma" y "la jefa" de tu hermano son **dos registros distintos**. Cuando tu mamá acepta cada solicitud (`person_link_requests`), los dos apuntan a su usuario (`linked_user_id`), pero cada uno conserva su apodo y su foto.
- Mientras la persona no está vinculada, debe tener al menos nombre (`full_name`, máx. 80) o apodo (`nickname`). Vinculada, ambos y la foto son opcionales; el nombre visible sigue la precedencia `nickname ?? full_name ?? users.display_name`.
- Invitar a alguien sin cuenta crea un registro mínimo en `email_invitations` (solo `to_email_hash` para anti-spam; sin PII ni `status`). Ya con cuenta, se le envía una solicitud en `person_link_requests` sin vencimiento (puede aceptarse, rechazarse o cancelarse).
- Al aceptar una solicitud de vínculo, quien acepta elige si vincula a una de sus personas sin cuenta (conservando apodo, foto, etiquetas y recuerdos) o si crea una persona nueva ya vinculada con apodo y parentesco opcionales. Si ya tenía a esa persona vinculada, solo confirma sin duplicar.
- `users.email_hash` guarda el HMAC-SHA256 del correo normalizado para comprobar si un correo ya tiene cuenta sin consultar `auth.users` de Supabase ni guardar correos en texto claro.
- **Privacidad en `users`:** `discoverable_by` controla si el usuario aparece en `GET /users/search` por nombre/prefijo (`name_or_username`) o solo por usuario exacto (`username_only`, manteniendo visibilidad para quienes ya tienen vínculo o solicitud pendiente); `accepts_link_requests` pausa nuevas solicitudes (`403 LINK_REQUESTS_PAUSED`) sin afectar las ya pendientes ni las que el usuario envíe; `show_network` decide si sus conexiones mutuas aparecen en la vista de red (`GET /persons/graph`) de terceros (ambos extremos deben tenerlo en `true`).
- Vincular no da acceso al contenido de nadie en ninguna dirección: solo los `access_grants` dan acceso.
- Las **menciones** solo dicen quién aparece. No dan acceso ni le notifican nada a la persona.

**Permisos.**
- Un `access_grant` se da sobre una carpeta o un recuerdo, a una persona o a una etiqueta, todos de la misma cuenta (`account_id`). Llega a la cuenta real de las personas vinculadas.
- En carpetas el nivel siempre es `comment` (ver, comentar, reaccionar) y se hereda.
- `contribute` (subir contenido) solo se da directo en un recuerdo y a una persona (de forma inmediata al guardar en Compartir, con aviso al invitado). Un recuerdo puede tener varias personas colaboradoras, cada una con su fila en `access_grants`.
- `inherits_access = false` corta la herencia.

**Aportaciones.** Quien sube no puede borrar; solo la cuenta dueña del recuerdo. El espacio se cobra a esa cuenta.

**Notificaciones.** Buzón global por usuario, solo dentro de la app (`notifications`). El estado vivo de una solicitud se lee de `person_link_requests` al hidratar. El frontend consulta el conteo de no leídos cada 5 minutos y al volver a la pestaña. El tipo es un enum; se agregan valores solo cuando el módulo correspondiente exista.

## Restricciones en la base

Reglas que la base garantiza además de las llaves foráneas simples. Las marcadas "Prisma" están declaradas en `schema.prisma` (todas las llaves compuestas, incluidas las de relaciones opcionales). Las marcadas "SQL" son las que Prisma no expresa (CHECK, únicos parciales, RLS) y viven a mano en las migraciones (ver la skill `base-de-datos` antes de generar una migración).

| Tabla | Regla | Cómo |
|-------|-------|------|
| users | `username` en minúsculas, 3-30 caracteres (`a-z`, `0-9`, `.`, `_`), sin punto al inicio/fin ni `..` | CHECK (SQL) |
| users | `email_hash` indexado para detectar cuentas existentes sin PII ni `auth.users` | Índice (Prisma) |
| access_grants | Exactamente uno de `folder_id` / `memory_id` | CHECK (SQL) |
| access_grants | Exactamente uno de `person_id` / `tag_id` | CHECK (SQL) |
| access_grants | En carpetas el nivel es `comment` | CHECK (SQL) |
| access_grants | `contribute` solo con `memory_id` y `person_id` | CHECK (SQL) |
| access_grants | Un permiso por recurso y destinatario | Únicos parciales (SQL) |
| access_grants | Carpeta, recuerdo, persona y etiqueta de la misma cuenta que `account_id` | Llaves compuestas `(x_id, account_id)` (Prisma) |
| person_tags | Persona y etiqueta de la misma cuenta | Llaves compuestas (Prisma) |
| memories | La carpeta es de la misma cuenta que el recuerdo | Llave compuesta (Prisma) |
| memories | `title` entre 1 y 120 caracteres; `place` nulo o entre 1 y 200 caracteres | CHECK (SQL) |
| memories | La portada (`cover_media_id`) es un archivo del mismo recuerdo; al borrar el archivo solo se limpia `cover_media_id` | Llave compuesta `(cover_media_id, id) → media(id, memory_id)` con `ON DELETE SET NULL ("cover_media_id")` (SQL) + índice parcial `WHERE cover_media_id IS NOT NULL` (SQL) |
| folders | La carpeta padre es de la misma cuenta | Llave compuesta (Prisma) |
| folders | `name` entre 1 y 80 caracteres | CHECK (SQL) |
| folders | Una carpeta no es su propio padre | CHECK (SQL); los ciclos más largos los valida el service |
| folders | La portada (`cover_media_id`) referencia a `media` con `ON DELETE SET NULL`; excluyente con `cover_storage_key` (`folders_cover_exclusive`); pertenencia a la rama/subramas, `kind = photo` y `status = ready` las valida el service | FK simple (Prisma) + CHECK + índice parcial `WHERE cover_media_id IS NOT NULL` (SQL) |
| memories | Portada independiente (`cover_storage_key`) excluyente con `cover_media_id` (`memories_cover_exclusive`) | CHECK (SQL) |
| folders, memories, persons, tags | `(id, account_id)` único, para las llaves compuestas | Único (Prisma) |
| media | `(id, memory_id)` único, para la llave compuesta de portada en `memories`; índice parcial de galería `WHERE status = 'ready'` | Único (Prisma) + índice parcial (SQL) |
| persons | `persons_displayable_check`: requiere `nickname IS NOT NULL OR full_name IS NOT NULL OR linked_user_id IS NOT NULL` | CHECK (SQL) |
| persons | `persons_full_name_nonempty_check`: `full_name` nulo o no vacío (`full_name IS NULL OR length(btrim(full_name)) > 0`, máx. 80) | CHECK (SQL) |
| persons | Un registro por usuario vinculado en cada cuenta | Único parcial (SQL) |
| tags | `name` en minúsculas, sin espacios al inicio/fin y no vacío | CHECK (SQL) |
| person_link_requests | `person_id` pertenece a `from_account_id` | Llave compuesta `(person_id, from_account_id)` (Prisma) |
| person_link_requests | No puede enviarse solicitud a sí mismo (`from_user_id <> to_user_id`) | CHECK (SQL) |
| person_link_requests | Una sola solicitud pendiente por persona | Único parcial `WHERE status = 'pending'` (SQL) |
| person_link_requests | Una sola solicitud pendiente por `(from_account_id, to_user_id)` | Único parcial `WHERE status = 'pending'` (SQL) |
| person_link_requests | Sin solicitudes cruzadas simultáneas `LEAST/GREATEST(from_user_id, to_user_id)` | Único parcial `WHERE status = 'pending'` (SQL) |
| email_invitations | Rate-limit por cuenta (`from_account_id, created_at`) y por destinatario (`to_email_hash, created_at`) | Índices (Prisma) |
| notifications | Conteo rápido de no leídos (`user_id WHERE read_at IS NULL`) y cursor (`user_id, created_at DESC, id DESC`) | Índice parcial (SQL) + índice cursor (Prisma) |
| reactions | Una sola reacción por usuario en el recuerdo o en el archivo (`reactions_memory_user_key`, `reactions_media_user_key`) | Únicos parciales (SQL) |
| mentions | Una mención por persona, en el recuerdo o en el archivo | Únicos parciales (SQL) |
| media | `size_bytes >= 0` | CHECK (SQL) |
| plan_limits | `value >= 0` | CHECK (SQL) |
| addons | `value > 0` | CHECK (SQL) |
| prices | Exactamente uno de `plan_id` / `addon_id`, `amount_cents >= 0`, un precio activo por `(plan_id, interval)` y `(addon_id, interval)` | CHECK + únicos parciales `WHERE active = true` (SQL) |
| subscription_addons | `quantity > 0` y un registro por `(subscription_id, addon_id)` | CHECK (SQL) + único (Prisma) |
| family_invitations | No invitarse a sí mismo (`invited_by_user_id <> invitee_user_id`) y una sola invitación `pending` por `(subscription_id, invitee_user_id)` | CHECK + único parcial `WHERE status = 'pending'` (SQL) |
| stripe_events | Idempotencia transaccional de webhooks de Stripe (`id` único PK) | PK (Prisma) + RLS (SQL) |
| todas | RLS activado y sin políticas (nadie entra por la API pública de Supabase) | SQL |

## Borrado

Comportamiento actual:

- **Cuentas y usuarios con contenido no se pueden borrar todavía.** Las columnas de autoría (`created_by_user_id`, `uploaded_by_user_id`, `author_user_id`, `granted_by_user_id`) y la cuenta dueña de una suscripción bloquean el borrado (`RESTRICT`). El flujo de baja de cuentas y usuarios está pendiente de diseño.
- Una carpeta con subcarpetas o recuerdos no se puede borrar; primero se vacía.
- Al borrar un recuerdo se borran en cascada sus archivos (filas de `media`), menciones, comentarios, reacciones y permisos.
- Al borrar una persona o etiqueta se borran sus permisos, menciones y solicitudes de vínculo (`person_link_requests`).
- **Los archivos del storage no los borra la base**: el service que borra filas de `media` (directa o indirectamente) debe borrar también sus objetos del storage.
