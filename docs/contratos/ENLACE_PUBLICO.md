# Contrato · Enlace público y QR de un recuerdo

Estado: **Implementado (migración `16_memory_public_links` pendiente de `prisma migrate deploy`).**

- Diseño: lienzo Design, sección "Dandays nuevo · Enlace público y QR de un recuerdo" (https://claude.ai/artifact/XnWLsiA3RgE2ngLdHZhCyh). Tableros: `Enlace-Compartir`, `M-Enlace-Compartir`, `Enlace-Dialogos`, `Publico-Recuerdo`, `M-Publico-Recuerdo`, `Publico-Estados` y `M-Publico-Estados`.
- Pantalla: `docs/pantallas/ENLACE_PUBLICO.md`.
- Relacionados:
  - `docs/contratos/RECUERDOS.md`: sección 0 (permisos) y sección 9 (Compartir).
  - `docs/DOMINIO.md`.
  - La skill `base-de-datos`.

> **Rediseño (diseñado, sin implementar):** el enlace se activa desde **Privacidad → «Público»** (`PUT /memories/:id/access` con `public: true`, `docs/contratos/RECUERDOS.md` §9.1) o con «Hacerlo público» dentro de Compartir. Compartir ya no tiene el interruptor; conserva el QR, copiar, descargar, imprimir, crear enlace nuevo y desactivar. Los endpoints de esta página no cambian. «Público» guarda una opción base de `view_mode`, a la que vuelve el recuerdo al desactivar el enlace.

## 1. Reglas de negocio

- **Privado por defecto.** Un recuerdo no tiene enlace público hasta que alguien lo activa, recuerdo por recuerdo. No existe un enlace público para una rama ni para una cuenta completa.
- **Quién lo administra:** solo el dueño del recurso (`viewer.canShare`, rol `owner` de `AccessResolver`). Los invitados con `comment` o `contribute` no ven la sección ni los endpoints, y tampoco saben si hay un enlace activo.
- **Un solo enlace activo por recuerdo.** Se puede desactivar o reemplazar por uno nuevo. En los dos casos el token anterior deja de funcionar **al instante**, y con él todos los QR impresos o compartidos.
- **Quién lo abre:** cualquiera que tenga el token, sin iniciar sesión. Si alguien con sesión abre `/r/[token]`, ve la misma página pública: el enlace no le da acceso dentro de la app ni lo agrega a ninguna lista.
- **Qué muestra el enlace:**
  - el título, la fecha (`happenedAt`), el lugar, la emoción y la descripción;
  - las fotos, los videos y los audios en estado `ready`, incluidos los que se suban después;
  - el nombre público de quien comparte (`users.display_name` del dueño).
- **Qué nunca muestra:**
  - las menciones ni las personas de la cuenta, con sus apodos o fotos privadas;
  - comentarios, me gusta, conteos ni quién más tiene acceso;
  - la rama o la ruta de ramas, ni otros recuerdos;
  - el usuario (`username`) ni el correo de quien comparte.
- **Modo de acceso (`access_mode`):**
  - `view_only` es el único activo en v1.
  - `contribute` («Ver y subir fotos», para eventos) ya existe en el enum, pero la API lo rechaza con `422 PUBLIC_LINK_MODE_UNAVAILABLE`. Cuando se habilite exigirá iniciar sesión, para evitar spam y registrar quién subió cada foto. Su contrato se escribirá aparte.
- **Ciclo de vida:**
  - Si se borra el recuerdo, sus enlaces se borran en cascada y la página pública responde «ya no está disponible».
  - Mover el recuerdo a otra rama o cambiar sus permisos internos no afecta el enlace.
- **Sin avisos ni métricas en v1.** No se notifica a nadie al activar, desactivar o abrir el enlace, y no se cuentan las visitas. La pantalla lo dice: «Desde aquí no se ve quién lo abrió».

## 2. Base de datos

Usa el siguiente número de migración libre: `15`, si los avisos de pagos todavía no lo tomaron. Se genera offline con `prisma migrate diff`, sin BOM, y el SQL manual se agrega a mano. La aplica el usuario.

**Enum** `memory_public_link_access_mode`: `view_only`, `contribute`.

**Tabla `memory_public_links`:**

| Columna | Tipo | Regla |
|---|---|---|
| `id` | `uuid` PK | `gen_random_uuid()` |
| `memory_id` | `uuid` NOT NULL | FK a `memories(id)` `ON DELETE CASCADE` |
| `token` | `varchar(32)` NOT NULL | `UNIQUE`. Aleatorio, no predecible (ver abajo). |
| `access_mode` | `memory_public_link_access_mode` NOT NULL | DEFAULT `'view_only'` |
| `revoked_at` | `timestamptz` NULL | `NULL` = activo |
| `created_by_user_id` | `uuid` NOT NULL | FK a `users(id)` `ON DELETE RESTRICT`, igual que `memories.created_by_user_id` |
| `created_at` | `timestamptz` NOT NULL | DEFAULT `now()` |

**SQL manual en la migración:**
```sql
CREATE UNIQUE INDEX "memory_public_links_one_active_per_memory"
  ON "memory_public_links" ("memory_id") WHERE "revoked_at" IS NULL;
ALTER TABLE "memory_public_links" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "memory_public_links"
  ADD CONSTRAINT "memory_public_links_token_format" CHECK ("token" ~ '^[A-Za-z0-9_-]{22}$');
```
- El índice parcial garantiza un solo enlace activo por recuerdo, aunque lleguen dos solicitudes a la vez.
- RLS se activa sin políticas, como en todas las tablas; `prisma-rls.test.ts` lo vigila.
- Prisma: modelo `MemoryPublicLink` con `@@map("memory_public_links")` e índice en `memoryId`.

**Token:**
- `crypto.randomBytes(16).toString('base64url')`: 22 caracteres y 128 bits de azar. Nunca se usa un UUID ni algo derivado del id.
- Se guarda en claro para poder volver a mostrar el enlace y el QR al dueño. No da acceso a la cuenta, solo a un recuerdo en modo lectura, y se revoca al instante.
- Antes de ir a la base, la ruta pública valida el formato con la misma expresión. Si no coincide, responde `404` sin consultar nada.

## 3. Endpoints para el dueño (con sesión)

Todos usan `defineRoute` con `auth: true` y `account: true`, y viven en un módulo nuevo `public-links` con el patrón repository.

| Endpoint | Uso |
|---|---|
| `GET /api/v1/memories/:memoryId/public-link` | Lee el enlace activo, o `null`. |
| `PUT /api/v1/memories/:memoryId/public-link` | Lo activa, o cambia su modo si ya existe. Idempotente. |
| `POST /api/v1/memories/:memoryId/public-link/rotate` | «Crear enlace nuevo»: revoca el activo y crea otro en una sola transacción. |
| `DELETE /api/v1/memories/:memoryId/public-link` | «Desactivar enlace»: marca `revoked_at = now()`. Idempotente, `204`. |

**Respuesta de `GET`:**
```json
{ "link": { "id": "uuid", "token": "k7Qm2xPa9RfT4wLb8nZc3v", "url": "https://dandays.app/r/k7Qm2xPa9RfT4wLb8nZc3v", "accessMode": "view_only", "createdAt": "2026-12-21T15:00:00Z" } }
```
`link` es `null` si no hay enlace activo.

**Cuerpo de `PUT`:**
```json
{ "accessMode": "view_only" }
```
- Responde `200` con el mismo objeto `link`. Si ya había un enlace activo, conserva su token.
- `accessMode: "contribute"` → `422 PUBLIC_LINK_MODE_UNAVAILABLE`.

**`POST …/rotate`:** responde `201` con el `link` nuevo y su token distinto. Si no había enlace activo, crea uno.

**Reglas comunes:**
- `url` se arma en el backend con `APP_URL` + `/r/` + token, para que el frontend no componga rutas.
- Sin acceso al recuerdo → `404 NOT_FOUND`. Invitado sin `canShare` → `403 FORBIDDEN`. Es la misma convención que `PUT /memories/:memoryId/access`.
- Los cambios se guardan al instante. No dependen del botón «Guardar» del diálogo, que solo envía `PUT …/access`.

## 4. Endpoint público (sin sesión)

`GET /api/v1/public/memories/:token?cursor=&limit=24`
- `defineRoute` **sin** `auth` ni `account`. Es la única ruta de contenido sin sesión.
- `limit` va de 1 a 48, con 24 por defecto. `cursor` pagina la galería.

**Respuesta `200`:**
```json
{
  "memory": {
    "title": "Los 60 de mamá",
    "happenedAt": "2025-12-14",
    "place": "Casa de la abuela, Toluca",
    "emotion": "happy",
    "description": "Le organizamos la comida sorpresa…",
    "sharedBy": { "displayName": "Ana Ruiz" }
  },
  "media": {
    "items": [
      { "id": "uuid", "kind": "photo", "url": "https://…signed…", "expiresAt": "2026-12-21T15:10:00Z" },
      { "id": "uuid", "kind": "video", "url": "https://…signed…", "expiresAt": "2026-12-21T15:10:00Z" }
    ],
    "total": 24,
    "nextCursor": "opaque-or-null"
  }
}
```
- `media.items` solo trae `photo` y `video` en estado `ready`. La portada va primero y el resto sigue el orden del detalle.
- No devuelve `memoryId`, `accountId`, `folderId` ni ids de usuario. El `id` de cada archivo sirve solo como clave de la galería.
- `sharedBy.displayName` sale del usuario dueño de la cuenta, no de ninguna persona de la lista.
- **URLs firmadas de corta duración:** el enlace `/r/[token]` **no caduca** (queda abierto hasta que el dueño lo desactive o rote). Lo que caduca son únicamente las URLs firmadas temporales de Storage para los archivos, controladas por la variable opcional `PUBLIC_MEDIA_READ_URL_TTL_SECONDS` en `backend/.env` (por defecto `600` = 10 minutos, definida en `shared/storage/media-rules.ts` y `config/env.ts`). Se firman en lote con `createSignedReadUrls`. Si una firma falla, ese archivo se omite.

**Encabezados de la respuesta:**
- `Cache-Control: no-store`
- `X-Robots-Tag: noindex, nofollow`
- `Referrer-Policy: no-referrer`

**Errores:**

| Caso | Respuesta |
|---|---|
| Token mal formado, inexistente o revocado, o recuerdo borrado | `404 NOT_FOUND`. Es el **mismo** cuerpo en todos los casos, para no revelar si un token existió. |
| Demasiadas solicitudes | `429 RATE_LIMITED`, con `Retry-After`. |
| Falla interna | `500 INTERNAL_ERROR`, y la pantalla muestra «No pudimos cargar este recuerdo». |

**Rate limit (decisión por aprobar):** hoy el backend no tiene ninguno, y en Vercel serverless un contador en memoria no sirve. Las opciones son:
1. **Recomendada:** una regla de Vercel Firewall sobre `/api/v1/public/*` y `/r/*`, por ejemplo 60 solicitudes por minuto por IP. Es configuración, sin código ni dependencias, y se anota en `docs/SUPABASE.md` sección 7 como paso de producción.
2. Un contador en Postgres por IP y minuto. No agrega dependencias, pero suma una escritura por visita.
3. Upstash Redis. Es una dependencia nueva y necesita aprobación.

En cualquiera de las tres, `RATE_LIMITED` entra al `ERROR_CATALOG` para que el frontend lo tipe.

## 5. Errores nuevos en `ERROR_CATALOG`

| Código | Estado | Cuándo |
|---|---|---|
| `PUBLIC_LINK_MODE_UNAVAILABLE` | 422 | Se pide `contribute` mientras no esté habilitado. |
| `RATE_LIMITED` | 429 | Se supera el límite de la ruta pública. |

## 6. Frontend (resumen; el detalle está en la pantalla)

- `/r/[token]` es pública: se agrega `'/r/'` a `publicRoutePrefixes` en `lib/routes.ts`. No se refresca la sesión ni se exige.
- La página llama al endpoint público desde el servidor, con un cliente de `openapi-fetch` **sin** token de sesión.
- Metadatos de la página:
  - `robots: { index: false, follow: false }`;
  - `referrer: 'no-referrer'`, para que el token no se filtre a otros sitios por el encabezado `Referer`;
  - Open Graph genérico («Un recuerdo compartido contigo · Dandays») sin título ni foto del recuerdo (ver Pendientes).
- El QR se genera en el navegador a partir de `link.url`. Generarlo requiere una librería: es una **dependencia nueva por aprobar**, por ejemplo `qrcode`, que es pequeña y no tiene dependencias propias.

## 7. Pruebas mínimas

**Servicio:**
- Solo el dueño activa, rota o desactiva; el invitado recibe `403` y el que no tiene acceso, `404`.
- `PUT` es idempotente y conserva el token.
- `rotate` deja exactamente un enlace activo con un token distinto.
- Pedir `contribute` responde `422`.

**Endpoint público:**
- Un token revocado, inexistente o mal formado da el mismo `404`.
- Un token mal formado no llega a consultar la base.
- La respuesta no incluye menciones, comentarios, reacciones, audios, archivos `pending` ni ids internos.
- Lleva los encabezados `no-store` y `noindex`.

**Base:**
- `prisma-rls.test.ts` cubre la tabla nueva.
- El índice parcial rechaza un segundo enlace activo para el mismo recuerdo.

## Decididas

- Privado por defecto, activación explícita recuerdo por recuerdo y solo por el dueño.
- Se configura dentro del diálogo «Compartir» del recuerdo, en la sección «Enlace público y QR».
- Un solo enlace activo; desactivarlo o crear uno nuevo invalida al instante los QR anteriores.
- `view_only` en v1. `contribute` existe en el enum y exigirá sesión cuando se habilite.
- `GET /public/memories/:token` va sin sesión, con URLs firmadas cortas, `noindex, nofollow` y rate limit.
- Nunca se exponen las personas de la cuenta, los comentarios ni las reacciones.

## Pendientes (para decidir con el usuario)

1. **Rate limit:** cuál de las 3 opciones de la sección 4.
2. **Librería de QR:** se necesita aprobar la dependencia.
3. **Vista previa al compartir por WhatsApp (Open Graph):** genérica (recomendado) o con el título y la portada. Con la portada, la imagen queda en los servidores de WhatsApp y otras apps aunque después se desactive el enlace.
4. **Audios:** fuera en v1. Pueden ser notas de voz íntimas; si se incluyen, conviene un interruptor aparte.
5. **Reportar contenido:** un enlace «Reportar» en la página pública, para abuso, antes de abrir `contribute`.
6. **Límite por plan:** hoy cualquier plan puede activar enlaces. Si se quiere limitar, sería con una funcionalidad en `plan_features`.
