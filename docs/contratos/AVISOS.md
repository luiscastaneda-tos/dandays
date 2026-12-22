# Contrato · Avisos y solicitudes de vínculo

Estado: **implementado en backend y frontend** (migración `6_link_requests_and_notifications` aplicada).

- Diseños: lienzo Design, sección "Dandays nuevo · Avisos y solicitudes de conexión".
- Pantallas para el frontend: `docs/pantallas/AVISOS.md`.
- Relacionado: `docs/contratos/PERSONAS.md`, secciones 6 (vincular y cancelar) y 7 (invitar por correo).

Reglas generales:
- Todos los endpoints viven bajo `/api/v1` y llevan `auth: true`.
- Los endpoints que leen o crean `persons` (`GET /link-requests/:id`, `POST /link-requests/:id/accept`, `POST /persons/link-requests`, `POST/DELETE /persons/:personId/link-request`) llevan además `account: true`.
- `notifications` es un **buzón global por usuario**, nunca acoplado a una tabla ni a una cuenta: siempre se filtra por `notifications.user_id = <usuario autenticado>`.
- Los errores van al catálogo (`ERROR_CATALOG`) con mensaje claro.

---

## 1. Qué hay que hacer

1. **Migración `6_link_requests_and_notifications` (aplicada, ver sección 5):**
   - Reemplaza la tabla anterior por dos tablas exactas: **`person_link_requests`** y **`email_invitations`**.
   - Agrega `email_hash` (HMAC-SHA256 con `EMAIL_HASH_SECRET`) a `users` para comprobar si un correo ya tiene cuenta sin consultar `auth.users` de Supabase ni guardar correos en texto claro.
   - Agrega índices en `notifications`: índice parcial de no leídos e índice de cursor `(user_id, created_at DESC, id DESC)`.
2. **Módulo `notifications`**: listar con conteos, contar no leídos, marcar uno como leído y marcar todos; exponer la interfaz `NotificationsPublisher` inyectable en otros módulos.
3. **Módulo `link-requests`** (solicitudes de vínculo):
   - enviar solicitud sobre persona existente (`POST /persons/:personId/link-request`),
   - enviar solicitud atómica creando persona desde búsqueda (`POST /persons/link-requests`),
   - **cancelar solicitud** si el remitente se equivocó (`DELETE /persons/:personId/link-request`),
   - ver detalle para aceptar (`GET /link-requests/:id`),
   - aceptar eligiendo persona sin cuenta existente, persona nueva o confirmar si ya la tenías vinculada (`POST /link-requests/:id/accept`),
   - rechazar en silencio (`POST /link-requests/:id/decline`).
4. **Módulo `email-invitations`**: enviar correo neutro de invitación (`POST /email-invitations`), sin guardar correos en texto claro ni avisar automáticamente cuando la persona se registre.
5. **Actualizar `GET /persons` (`pendingLink`) y `GET /users/search` (`relationStatus` de 4 estados)** una vez exista `person_link_requests`.

---

## 2. Endpoints de avisos (`notifications`)

| Endpoint | Auth | Uso |
|---|---|---|
| `GET /notifications?filter=all\|unread\|requests&limit=&cursor=` | `auth: true` | Lista del desplegable (`limit=5`) y de `/avisos`, con conteos. |
| `GET /notifications/unread-count` | `auth: true` | `{ count }`. La campana lo consulta cada 5 minutos y al volver a la pestaña (con throttle de 30 s). |
| `POST /notifications/:id/read` | `auth: true` | Marca uno como leído. Responde `204`. |
| `POST /notifications/read-all` | `auth: true` | "Marcar todo como leído". Responde `204`. |

**Respuesta de `GET /notifications`:**
```json
{
  "items": [
    {
      "id": "uuid",
      "type": "invitation_received",
      "createdAt": "2026-12-14T15:00:00Z",
      "readAt": null,
      "actor": {
        "userId": "uuid",
        "displayName": "Diego Martínez",
        "username": "diegomtz",
        "avatarUrl": null
      },
      "target": {
        "kind": "link_request",
        "linkRequestId": "uuid",
        "status": "pending",
        "theirLabel": "Hermana"
      }
    }
  ],
  "nextCursor": null,
  "counts": {
    "unread": 2,
    "pendingRequests": 1
  }
}
```

**Cómo se hidrata cada aviso al leer:**
- `actor` se resuelve en vivo desde `users` (con avatares firmados en lote vía `createSignedReadUrls`). Si el usuario ya no existe, `actor: null` y el frontend muestra «Alguien».
- `target` no guarda URLs: solo `kind`, ids y etiquetas hidratadas en vivo.
- Para `invitation_received`: `status` se lee en vivo de `person_link_requests.status` (`pending | accepted | declined | canceled`). Si la solicitud fue borrada en cascada (porque el remitente eliminó la persona), se devuelve `status: "canceled"` y `theirLabel: null` para que nunca truene ni muestre botones rotos.
- `theirLabel`: `persons.relationship ?? (nickname diferente al displayName del receptor ? persons.nickname : null)`. Si el remitente solo copió el nombre real del receptor al usar «Agregar y vincular», `theirLabel` va en `null` para no decir «te agregó como ‹Diego Martínez›».
- Para `invitation_accepted`: `target` devuelve `{ kind: "person", personId: "uuid", personDisplayName: "Mamá" }` (hidratado en vivo; si la persona ya se borró, `personDisplayName: null`).

**Tipos de `target` activos hoy:**

| `type` en BD | `target.kind` | Campos | Destino en el frontend |
|---|---|---|---|
| `invitation_received` | `link_request` | `linkRequestId`, `status`, `theirLabel` | Si `status === "pending"`, abre el diálogo «Aceptar solicitud». |
| `invitation_accepted` | `person` | `personId`, `personDisplayName` | `/personas/[personId]` |
| `folder_shared` | `folder` | `folderId`, `folderName` | `/recuerdos/ramas/[folderId]` |
| `memory_shared`, `memory_collaboration_invited` | `memory` | `memoryId`, `memoryTitle` | `/recuerdos/[memoryId]` |
| `memory_media_added` | `memory_media` | `memoryId`, `memoryTitle`, `photos`, `videos`, `audios` | `/recuerdos/[memoryId]/fotos` |
| `memory_commented`, `memory_liked` | `memory_activity` | `memoryId`, `memoryTitle`, `mediaId`, `mediaKind` | `/recuerdos/[memoryId]` (o `?foto=[mediaId]` si aplica) |
| `family_invitation_received` | `family_invitation` | `familyInvitationId`, `planName`, `status`, `blockedReason` | Botones inline Aceptar / Rechazar si `status === "pending"` y `blockedReason === "none"`; de lo contrario navega a `/cuenta/membresia`. |
| `family_invitation_accepted`, `family_member_removed`, `family_member_left` | `membership` | `planName` | `/cuenta/membresia` |
| `subscription_payment_failed` | `billing` | `planName` | `/cuenta/membresia` (`actor: null`, ícono de alerta del sistema sin «Alguien») |
| Cualquiera de rama, recuerdo o invitación sin acceso vigente | `unavailable` | — | No navega. |

*(Los tipos de recuerdos se agregarán en su migración cuando exista el módulo de Recuerdos — nunca antes. Ver receta en `.claude/skills/base-de-datos/SKILL.md`:*
- *`memory_shared` (`{ actorUserId, memoryId }`) y `folder_shared` (`{ actorUserId, folderId }`): cuando te dan acceso a un recuerdo o carpeta para ver/comentar/reaccionar; usar `folder_shared` aparte evita disparar 50 avisos al compartir una carpeta. Al leer, el backend verifica que el permiso siga vigente para no filtrar el título si se revocó o borró.*
- *`memory_collaboration_invited` (o invitación a colaborar): cuando te invitan a subir fotos/audios/videos en un recuerdo.*
- *`memory_updated` (opcional cuando alguien sube nuevo contenido a un recuerdo compartido): agrupar por lote o actualizar el aviso no leído reciente de ese recuerdo para no mandar 10 avisos por 10 fotos.)* → Implementado como `memory_media_added` (sección 2.1).

### 2.1 Aviso «agregó fotos a tu recuerdo» (`memory_media_added`)

Migración `9_memory_media_added`: `ALTER TYPE "notification_type" ADD VALUE 'memory_media_added';` (no se puede deshacer).

- **Cuándo se dispara:** en `POST /media/:mediaId/complete`, solo cuando el archivo pasa de `pending` a `ready` (si se repite la llamada sobre un archivo ya listo, no avisa).
- **Quién lo recibe:** los miembros de la cuenta dueña del recuerdo (`account_members`), **excepto quien subió el archivo**. Los demás colaboradores del recuerdo no reciben aviso por ahora.
- **Agrupación (un aviso por tanda):** si quien recibe ya tiene un aviso `memory_media_added` **sin leer**, del **mismo recuerdo** y del **mismo actor**, creado o actualizado en los últimos **60 minutos** (`MEMORY_MEDIA_GROUP_WINDOW_MS`), se suma el archivo a sus conteos y se mueve `created_at` a ahora para que suba al inicio de la lista. Si no, se crea uno nuevo. Al leerlo, la siguiente subida abre un aviso nuevo.
- **Concurrencia:** la búsqueda y la escritura corren en una transacción con `pg_advisory_xact_lock` por `(destinatario, recuerdo, actor)`, para que varias fotos confirmadas en paralelo no creen avisos duplicados.
- **Falla del aviso:** si publicar el aviso falla, la subida igual responde bien y solo se registra un `warn`.
- **Al leer:** `target` es `{ kind: "memory_media", memoryId, memoryTitle, photos, videos, audios }`. Si el recuerdo se borró o quien recibe ya no tiene acceso, se degrada a `{ kind: "unavailable" }`.
- **Texto en el frontend:** «‹Actor› agregó 12 fotos y un video a «‹título›».»

### 2.2 Avisos de comentarios y me gusta (`memory_commented`, `memory_liked`)

Migración `11_social_notifications`: agrega `memory_commented` y `memory_liked` a `notification_type`.

- **Cuándo se disparan:**
  - `memory_commented`: al crear un comentario (`POST /memories/:memoryId/comments`), sobre el recuerdo (`mediaId: null`) o sobre un archivo (`mediaId`).
  - `memory_liked`: al dar me gusta (`PUT /memories/:memoryId/like` o `PUT /media/:mediaId/like`), **solo cuando el me gusta se crea por primera vez** (`created: true`), nunca al repetir `PUT` ni al quitar el me gusta.
- **Quién los recibe:** los miembros de la cuenta dueña del recuerdo (`account_members`), más el colaborador que subió el archivo si el comentario/me gusta fue sobre un archivo de otro usuario que sigue teniendo acceso al recuerdo. Nunca se notifica al propio actor.
- **Anti-spam en me gusta:** `memory_liked` corre en transacción con `pg_advisory_xact_lock` por `(destinatario, recuerdo, archivo, actor)` y no inserta duplicados si ya existe un aviso `memory_liked` sin leer o creado en las últimas **24 horas** (`MEMORY_LIKE_DEDUPE_WINDOW_MS`) para esa misma combinación.
- **Validación en vivo al leer:** devuelve `target: { kind: "memory_activity", memoryId, memoryTitle, mediaId, mediaKind }`. Si se revocó el acceso, se borró el recuerdo, se borró el archivo (cuando `mediaId !== null`) o se borró el comentario (en `memory_commented`), se degrada a `{ kind: "unavailable" }`.
- **Reacciones (rediseño, `docs/contratos/RECUERDOS.md` §8.1):** solo se avisa al crear una reacción, no al cambiarla (así está en el código en curso). Propuesta pendiente: que `memory_liked` gane `kind` en el `payload` y el texto pase a «‹Actor› reaccionó con ❤️ a «‹título›»».
- **Texto y destino en frontend:** «‹Actor› comentó en «‹título›».» / «‹Actor› comentó en una foto de «‹título›».» y «‹Actor› le dio me gusta a «‹título›».» / «‹Actor› le dio me gusta a una foto de «‹título›».», abriendo `/recuerdos/[memoryId]` o `/recuerdos/[memoryId]?foto=[mediaId]`.

**Filtros:**
- `all`: todos los avisos del usuario.
- `unread`: solo `read_at IS NULL`.
- `requests`: solo `invitation_received` cuya `person_link_requests.status = 'pending'` (alineado con `counts.pendingRequests` y el estado vacío «No tienes solicitudes pendientes»).

**Orden:** `created_at desc, id desc`, con cursor estable.

**Errores:** si el aviso no existe o es de otro usuario, `404 NOT_FOUND`.

---

## 3. Endpoints de solicitudes de vínculo (`person_link_requests`)

| Endpoint | Auth | Uso |
|---|---|---|
| `POST /persons/:personId/link-request` | `auth` + `account` | Envía solicitud para vincular una persona sin cuenta existente con `{ userId }`. Responde `201` con `{ id, toUser, createdAt }`. |
| `POST /persons/link-requests` | `auth` + `account` | Endpoint atómico para «Agregar y vincular» desde búsqueda: body `{ userId, nickname?, relationship?, tagIds? }`. Crea la persona (si no llega `nickname`, usa `targetUser.displayName`) y envía la solicitud en una sola transacción. Responde `201` con la persona creada y su `pendingLink`. |
| `DELETE /persons/:personId/link-request` | `auth` + `account` | **Cancelar solicitud pendiente** (p. ej. si te equivocaste de persona o de usuario). Pone `status = 'canceled'`, libera el índice parcial de inmediato y marca como leído el aviso no leído del destinatario. Responde `204`. |
| `GET /link-requests/:id` | `auth` + `account` | Datos del diálogo de aceptar. Solo lo puede ver `to_user_id`. |
| `POST /link-requests/:id/accept` | `auth` + `account` | Aceptar eligiendo persona existente, nueva o confirmar si ya estaba vinculada. |
| `POST /link-requests/:id/decline` | `auth: true` | Rechazar. Responde `204`. **No avisa** a quien la envió y marca el aviso como leído. |

**Reglas de negocio clave:**
- **Sin vencimiento:** una solicitud solo sale de `pending` al aceptarse, rechazarse, cancelarse o borrarse la persona.
- **Sin límite diario global por cuenta** (abierto para conectar con toda tu gente).
- **Solo 1 pendiente a la vez** por persona, por `(from_account_id, to_user_id)` y por par simétrico `(LEAST, GREATEST)` — garantizado por índices únicos parciales.
- **Reenvío inmediato tras rechazo sin cooldown**, con un tope anti-acoso de **máximo 3 solicitudes al mismo usuario en 24 horas** desde la misma cuenta (`LINK_REQUEST_LIMIT_REACHED`).
- **Solicitud cruzada:** si B ya tenía una solicitud pendiente hacia A cuando A intenta enviarle a B, el backend responde `409 INCOMING_LINK_REQUEST_EXISTS` con `details: { linkRequestId }` (y en `GET /users/search`, `relationStatus: "incoming_pending"` ya le muestra la solicitud para aceptarla o rechazarla directo sin intentar crear otra).

**Respuesta de `GET /link-requests/:id`:**
```json
{
  "id": "uuid",
  "status": "pending",
  "from": {
    "userId": "uuid",
    "displayName": "Diego Martínez",
    "username": "diegomtz",
    "avatarUrl": null
  },
  "theirLabel": "Hermana",
  "alreadyLinkedPerson": null,
  "suggestions": [
    {
      "personId": "uuid",
      "displayName": "Diego",
      "relationship": "Hermano",
      "avatarUrl": null,
      "matchesName": true
    }
  ]
}
```

- `alreadyLinkedPerson`: `{ personId, displayName } | null`. Si no es `null`, el diálogo muestra «Ya lo tienes como ‹Diego›» y solo pide confirmar.
- `suggestions`: hasta 20 personas sin cuenta del receptor, priorizando las que coinciden con el nombre o `@usuario` del remitente (`matchesName: true`). Si tiene más, el diálogo busca con `GET /persons?linked=false&q=`.

**Cuerpo de `POST /link-requests/:id/accept`** (uno de los tres):
```json
{ "mode": "existing", "personId": "uuid" }
{ "mode": "new", "nickname": null, "relationship": "Hermano" }
{ "mode": "already_linked" }
```

**Qué hace `accept` en una sola transacción:**
1. Verifica que la solicitud exista, sea para `to_user_id = auth.userId` y esté `pending`.
2. **Lado de quien envió:** actualiza `persons.linked_user_id = auth.userId` en `request.person_id`.
3. **Lado del receptor:**
   - `existing`: verifica que `personId` sea de su cuenta y no esté vinculada (`linked_user_id IS NULL`), y actualiza `linked_user_id = request.from_user_id` (conserva apodo, foto, cumpleaños, etiquetas y recuerdos).
   - `new`: crea una persona en su cuenta con `linked_user_id = request.from_user_id`, apodo y parentesco opcionales.
   - `already_linked`: verifica que ya exista una persona de su cuenta vinculada a `request.from_user_id` y no crea duplicados.
4. Pone la solicitud en `status = 'accepted'`.
5. Marca `read_at = COALESCE(read_at, NOW())` en el aviso `invitation_received` correspondiente.
6. Crea el aviso `invitation_accepted` para `request.from_user_id` con `{ actorUserId: auth.userId, linkRequestId: request.id, personId: request.person_id }`.

**Errores de `link-requests`:**

| Código | Cuándo |
|---|---|
| `NOT_FOUND` | No existe la solicitud, la persona o el usuario, o no te pertenece. |
| `CANNOT_LINK_SELF` | Intentaste vincularte contigo mismo. |
| `PERSON_ALREADY_LINKED` | La persona ya tiene cuenta vinculada. |
| `USER_ALREADY_IN_PERSONS` | Otra persona de tu cuenta ya está vinculada a ese usuario. |
| `LINK_REQUEST_PENDING` | Ya existe una solicitud pendiente para esa persona o hacia ese usuario. |
| `INCOMING_LINK_REQUEST_EXISTS` | Esa persona ya te envió una solicitud pendiente (incluye `linkRequestId` en `details`). |
| `LINK_REQUEST_NOT_PENDING` | Ya se aceptó, rechazó o canceló. |
| `LINK_REQUEST_LIMIT_REACHED` | Superaste el tope anti-acoso de 3 envíos al mismo usuario en 24 h. |
| `VALIDATION_ERROR` | Cuerpo inválido. |

---

## 4. Invitación por correo (`email_invitations`)

| Endpoint | Auth | Uso |
|---|---|---|
| `POST /email-invitations` | `auth` + `account` | Body `{ email }`. Envía correo neutro de invitación por `EmailSender` (Resend) con `await` y responde `201`. |

**Reglas:**
- Normaliza `email.trim().toLowerCase()` y calcula `toEmailHash = HMAC-SHA256(EMAIL_HASH_SECRET, email)`.
- **Límites anti-spam (contando todos los intentos):**
  - **Máx. 20 correos en 24 h por cuenta** (`from_account_id`).
  - **Máx. 1 correo en 24 h desde la misma cuenta al mismo destinatario** (`from_account_id, to_email_hash`) y **máx. 2 correos en 24 h en total al mismo destinatario** (`to_email_hash`) para que nadie reciba spam de correos. Si se excede, responde `429 EMAIL_INVITATION_LIMIT_REACHED`.
- Consulta si existe algún usuario con `users.email_hash = toEmailHash`:
  - Si **NO existe**: envía el correo por Resend con enlace limpio a `/crear-cuenta` (sin token) y registra la fila en `email_invitations`.
  - Si **SÍ existe**: no envía correo, pero registra la fila igualmente para mantener el rate-limit y la respuesta idéntica.
- **Respuesta y mensaje siempre neutros:** nunca revela si ese correo tiene cuenta ni genera aviso automático al registrarse (protege la privacidad).

---

### 4.1 Pestaña «Enviadas» (rediseño)

Estado: **Diseñado, sin implementar.** Tableros: `Avisos-Enviadas`, `M-Avisos-Enviadas` y `Avisos-Enviadas-Estados`.

**Bloqueo actual (decisión del usuario):** `email_invitations` solo guarda `to_email_hash`. No tiene la dirección, ni estado, ni persona asociada, y la regla es que el correo nunca se guarda en claro ni se rastrea si la persona creó su cuenta. Con eso no se puede mostrar a quién se invitó, reenviar, ni saber si sigue «pendiente». La propuesta de abajo mantiene esas dos reglas:

| Cambio en `email_invitations` | Para qué |
|---|---|
| `person_id uuid NULL`, con FK compuesta `(person_id, from_account_id) → persons(id, account_id)` y `ON DELETE SET NULL (person_id)` | Saber para qué persona era («Invitación para «Abuela Tere»»). `POST /email-invitations` acepta `personId` opcional; el diálogo «Invitar a Lupita» ya lo conoce. |
| `to_email_hint varchar(80) NULL` | La dirección **enmascarada** para la lista: la primera letra, `•••` y el dominio (`t•••@correo.com`). Nunca la dirección completa. |
| `dismissed_at timestamptz NULL` | «Cancelar» la quita de la lista. |

- **Reenviar sin guardar el correo:** si la persona tiene `persons.email` (migración 14) y su hash coincide, se reenvía directo. Si no, la pantalla pide escribir el correo otra vez y el servidor comprueba que su hash coincida.
- **«Cancelar» no puede «desenviar»:** el correo ya llegó y su enlace a `/crear-cuenta` no tiene token. Solo la quita de «Enviadas» y deja de poder reenviarse desde ahí. La pantalla lo dice tal cual.
- **No hay «aceptada»:** sigue sin rastrearse el registro. Una invitación desaparece de la lista si se cancela, si pasan 30 días o si la persona de `person_id` queda vinculada (`linked_user_id` no nulo). Lo último es un vínculo que hice yo, no un rastreo de su registro.
- Las filas viejas, sin `to_email_hint` ni `person_id`, se muestran como «Invitación por correo · enviada el 3 dic» y siempre piden escribir el correo para reenviar.

**Endpoints:**

| Endpoint | Auth | Uso |
|---|---|---|
| `GET /sent?cursor=` | `auth` + `account` | Lista de la pestaña: `{ linkRequests: [...], emailInvitations: [...], nextCursor }`. Las solicitudes son pocas (como mucho 1 pendiente por persona) y van completas; las invitaciones paginan. |
| `DELETE /persons/:personId/link-request` | Existe | Cancelar una solicitud. Sin cambios. |
| `POST /email-invitations/:id/resend` | `auth` + `account` | Body `{ email? }`. Reenvía con las mismas reglas y límites que `POST /email-invitations`. Inserta una fila nueva (así cuentan los límites) y marca la anterior con `dismissed_at`. |
| `DELETE /email-invitations/:id` | `auth` + `account` | «Cancelar»: marca `dismissed_at`. Idempotente, `204`. Solo para invitaciones de mi cuenta; si no, `404`. |
| `GET /notifications` | Existe · cambiar | `counts` gana `sent` (solicitudes pendientes + invitaciones visibles) para el chip «Enviadas · N». |

**Elementos de `GET /sent`:**
```json
{
  "linkRequests": [ { "id": "uuid", "person": { "id": "uuid", "nickname": "Lupita" }, "toUser": { "userId": "uuid", "displayName": "Lupita Ruiz", "username": "lupitar", "avatarUrl": null }, "createdAt": "2026-12-20T10:00:00Z" } ],
  "emailInvitations": [ { "id": "uuid", "emailHint": "t•••@correo.com", "person": { "id": "uuid", "nickname": "Abuela Tere" }, "createdAt": "2026-12-22T10:30:00Z", "canResendAt": "2026-12-23T10:30:00Z", "needsEmailToResend": false } ],
  "nextCursor": null
}
```
- `canResendAt` es `null` si ya se puede reenviar. Si no, es la hora más temprana a la que se libera el límite **de mi cuenta**: el de 1 correo en 24 h a ese destinatario y el de 20 por día.
- El límite global de 2 correos en 24 h al mismo destinatario, contando otras cuentas, **no se revela**. Si bloquea el reenvío, la respuesta es el `429 EMAIL_INVITATION_LIMIT_REACHED` de siempre, con un mensaje neutro.
- `needsEmailToResend` es `true` si no hay un `persons.email` cuyo hash coincida.
- Un correo que no coincide con el hash responde `VALIDATION_ERROR` en `email` («No coincide con el correo invitado»).

---

## 5. Migración `6_link_requests_and_notifications`

1. **Eliminar tabla y enums legacy sin uso:** `DROP TABLE invitations`, `DROP TYPE invitation_type`, `DROP TYPE invitation_status`.
2. **Crear `link_request_status` (`pending`, `accepted`, `declined`, `canceled`) y tabla `person_link_requests`** con:
   - FK compuesta `(person_id, from_account_id)` → `persons(id, account_id) ON DELETE CASCADE`.
   - `CHECK (from_user_id <> to_user_id)`.
   - Índices únicos parciales `WHERE status = 'pending'`:
     - `(person_id)`
     - `(from_account_id, to_user_id)`
     - `(LEAST(from_user_id, to_user_id), GREATEST(from_user_id, to_user_id))`
   - Índices de consulta/rate-limit:
     - `(to_user_id, from_user_id) WHERE status = 'pending'`
     - `(from_account_id, to_user_id, created_at DESC)`
   - RLS activado sin políticas.
3. **Crear tabla `email_invitations`** (`id`, `from_user_id`, `from_account_id`, `to_email_hash`, `created_at`) con índices `(from_account_id, created_at DESC)`, `(from_account_id, to_email_hash, created_at DESC)` y `(to_email_hash, created_at DESC)`, y RLS activado sin políticas.
4. **Agregar `email_hash TEXT NULL` a `users`** con índice `users_email_hash_idx`. (Se escribe en `POST /me` y se sincroniza en `GET /me` desde `auth.email` usando `HMAC-SHA256` con `EMAIL_HASH_SECRET`.)
5. **Índices en `notifications`:**
   - `CREATE INDEX notifications_user_unread_idx ON notifications (user_id) WHERE read_at IS NULL;` (SQL parcial)
   - `CREATE INDEX notifications_user_id_created_at_id_idx ON notifications (user_id, created_at DESC, id DESC);` (Prisma)
   - Enum `notification_type` se queda con `invitation_received` e `invitation_accepted` (no se agregan valores hasta que existan módulos futuros).

**Payload de `notifications` (validado con Zod):**

| Tipo | Payload |
|---|---|
| `invitation_received` | `{ "actorUserId", "linkRequestId" }` |
| `invitation_accepted` | `{ "actorUserId", "linkRequestId", "personId" }` |
| `folder_shared` | `{ "actorUserId", "folderId" }` |
| `memory_shared`, `memory_collaboration_invited` | `{ "actorUserId", "memoryId" }` |
| `memory_media_added` | `{ "actorUserId", "memoryId", "photos", "videos", "audios" }` |
| `memory_commented` | `{ "actorUserId", "memoryId", "commentId", "mediaId" }` |
| `memory_liked` | `{ "actorUserId", "memoryId", "mediaId" }` |
| `family_invitation_received` | `{ "actorUserId", "familyInvitationId", "planName" }` |
| `family_invitation_accepted`, `family_member_removed`, `family_member_left` | `{ "actorUserId", "planName" }` |
| `subscription_payment_failed` | `{ "actorUserId": null, "planName" }` |

---

## 6. Orden de implementación

1. Migración `6_link_requests_and_notifications` (generada offline; aplicada por el usuario con `npx prisma migrate deploy`).
2. `users.email_hash` en `me` (`POST /me` y `GET /me`) + `EMAIL_HASH_SECRET` en `config/env.ts` y `.env.example`.
3. Módulo `notifications` + `NotificationsPublisher`.
4. Módulo `link-requests` + actualización de `GET /persons` (`pendingLink`) y `GET /users/search` (`relationStatus` de 4 estados).
5. Módulo `email-invitations` + `EmailSender` (Resend).
6. Frontend: cabecera móvil con campana, desplegable de avisos, `/avisos`, diálogo «Aceptar solicitud», flujo de cancelar solicitud y modales de «Vincular» / «Invitar por correo».
