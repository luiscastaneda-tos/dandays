# Contrato · Ramas y recuerdos

Estado: **Implementado completo (Bloques 1, 2 y 3)**: `AccessResolver`, `folders`, `memories`, `media`, `comments`, `reactions`, `access`, `shared`, `memories/years`, `persons/:personId/memories`, avisos de compartir/colaboración con degradación a `unavailable`, migración `8_memories` aplicada y todos los endpoints publicados en `backend/openapi.json`.

- **Nuevo**: no existe.
- **Existe · cambiar**: el endpoint ya está en `backend/openapi.json`, pero le falta lo que se indica.
- **Existe**: se usa tal como está.

Diseños: lienzo Design, sección "Dandays nuevo · Recuerdos y ramas" (https://claude.ai/artifact/XnWLsiA3RgE2ngLdHZhCyh). Pantallas para el frontend: `docs/pantallas/RECUERDOS.md`.

Reglas generales para todos los endpoints:
- Viven bajo `/api/v1`.
- Llevan `auth: true` y `account: true`. El `accountId` sale del middleware, nunca del cliente.
- Los errores van al catálogo con un mensaje claro.
- Las fotos y archivos se devuelven como URL firmada o `null`. Las URLs se firman en lote y, si Storage falla, se devuelve `null` en lugar de un 500.
- **Sin acceso = 404 `NOT_FOUND`.** Así no se revela que la rama o el recuerdo existen. Si hay acceso para ver, pero no para la acción, la respuesta es 403 `FORBIDDEN`.
- Las listas paginan con cursor y orden estable (por ejemplo `created_at desc, id desc`). El cursor es opaco.

---

## 0. Permisos: cómo se resuelve el acceso

Toda lectura y escritura pasa por un único servicio compartido, `AccessResolver`, en `shared/access`, con pruebas propias. Ningún módulo calcula permisos por su cuenta.

**Quién es el usuario frente a un recurso:**
1. **Dueño:** es miembro de la cuenta dueña del recurso (`account_members`). Puede hacer todo.
2. **Invitado:** el usuario tiene permiso si:
   - en la cuenta dueña existe una persona con `linked_user_id = <usuario>` (puede haber una o ninguna; hay un único parcial por cuenta), y
   - hay un `access_grant` hacia esa persona o hacia alguna de sus etiquetas, en uno de estos lugares:
     - **recuerdo:** directo en el recuerdo, o en su rama y las ramas de arriba;
     - **rama:** directo en la rama, o en las ramas de arriba.
   - La cadena de ramas de arriba se recorre hasta la primera rama con `inherits_access = false`. Esa rama cuenta; las de más arriba, no.
3. **Nivel efectivo:** el mayor de los permisos que apliquen. `contribute` > `comment`. En ramas siempre es `comment`.

**Qué puede hacer cada uno:**

| Acción | Dueño | `contribute` | `comment` |
|---|---|---|---|
| Ver rama o recuerdo, sus archivos y comentarios | ✓ | ✓ | ✓ |
| Comentar y dar me gusta | ✓ | ✓ | ✓ |
| Subir archivos a un recuerdo | ✓ | ✓ | – |
| Crear, renombrar, mover o borrar ramas y recuerdos | ✓ | – | – |
| Editar los datos del recuerdo y mencionar personas | ✓ | – | – |
| Elegir portada | ✓ | – | – |
| Borrar un archivo, aunque lo haya subido otro | ✓ | – | – |
| Borrar un comentario | ✓ | solo el suyo | solo el suyo |
| Ver y administrar quién tiene acceso | ✓ | – | – |

**Implementación sugerida:**
- Una consulta SQL con CTE recursiva para los ancestros (`WITH RECURSIVE`), que corta donde `inherits_access = false`.
- La función principal es `resolve(userId, { memoryId } | { folderId })`, que devuelve `{ role: 'owner' | 'contribute' | 'comment', accountId } | null`.
- Para las listas, una versión en lote: `filterAccessible(userId, ids)`.

**Rediseño (sección 9.1):** el recuerdo ganará `view_mode` y `upload_mode`, y «Solo yo» o «Solo algunos» cortarán la herencia de la rama. Lo que dice esta sección sigue siendo el comportamiento implementado.

**El dueño ve los permisos; el invitado no.** Las respuestas para invitados nunca incluyen quién más tiene acceso, ni las ramas de arriba a las que no tienen acceso.

---

## 1. Recuerdos · raíz (`/recuerdos`)

**Pantallas:** `Recuerdos` (escritorio), `M-Recuerdos` (celular) y la primera vez sin ramas (`Recuerdos-Estados`).

**Cómo funciona:**
- La pestaña **Mis recuerdos** muestra las ramas de primer nivel de mi cuenta y los recuerdos "Agregados recientemente".
- Cada rama muestra:
  - su portada;
  - cuántos recuerdos y cuántas ramas tiene **directamente adentro**;
  - su privacidad, solo para el dueño.
- Sin ramas solo aparece "Crear mi primera rama". El botón "Nuevo recuerdo" aparece cuando ya existe al menos una rama.

| Endpoint | Estado | Uso |
|---|---|---|
| `GET /folders?parentId=` | Existe | Ramas hijas. Sin `parentId`, las de primer nivel de mi cuenta. |
| `GET /memories?sort=recent&limit=4` | Existe | Agregados recientemente, solo de mi cuenta. |

**Respuesta de `GET /folders`:**
```json
{
  "items": [
    {
      "id": "uuid",
      "name": "Familia",
      "memoryCount": 18,
      "folderCount": 3,
      "cover": { "mediaId": "uuid", "url": "https://…", "isAuto": false },
      "access": {
        "mode": "shared",
        "inheritsAccess": true,
        "peopleCount": 5,
        "preview": [{ "displayName": "Mamá", "avatarUrl": null }]
      },
      "updatedAt": "2026-12-14T15:00:00Z"
    }
  ]
}
```

**Campos:**
- `cover`: la portada elegida, o, si no hay, la foto `ready` más reciente de los recuerdos que heredan de esta rama (ver sección 7). Si no hay ninguna foto, `null`.
- `access` solo viene si soy el dueño; si no, `null`. Sus valores:
  - `mode`:
    - `private`: nadie la ve.
    - `shared`: tiene permisos propios.
    - `inherited`: solo hereda permisos de arriba.
  - `inheritsAccess: false` se muestra como "No hereda".
  - `peopleCount`: personas distintas que la ven, contando las que llegan por etiqueta.
  - `preview`: las primeras 3.
- Orden: por nombre, sin distinguir mayúsculas.
- Sin paginación: las ramas por nivel son pocas. Tope de 200 por respuesta.

**Errores:** si `parentId` no existe o no tengo acceso, `NOT_FOUND`.

---

## 2. Dentro de una rama (`/recuerdos/ramas/[folderId]`)

**Pantallas:** `Rama` (escritorio) y `M-Rama` (celular, con la hoja del botón +).

| Endpoint | Estado | Uso |
|---|---|---|
| `GET /folders/:folderId` | Existe | Encabezado, migas de pan y permisos del usuario. |
| `GET /folders?parentId=:folderId` | Existe | Subramas. |
| `GET /folders/:folderId/memories?sort=recent\|happened&cursor=&limit=` | Existe | Recuerdos de la rama, solo los que están directamente en ella. |

**Respuesta de `GET /folders/:folderId`:**
```json
{
  "id": "uuid",
  "name": "Familia",
  "parentId": null,
  "breadcrumbs": [{ "id": "uuid", "name": "Familia" }],
  "memoryCount": 18,
  "folderCount": 3,
  "cover": { "mediaId": "uuid", "url": "https://…", "isAuto": true },
  "access": { "mode": "shared", "inheritsAccess": true, "peopleCount": 5, "preview": [] },
  "viewer": { "role": "owner", "canEdit": true, "canShare": true },
  "createdAt": "2025-03-03T00:00:00Z"
}
```

**Campos:**
- `breadcrumbs`: para el dueño, desde la raíz. Para un invitado, empiezan en la rama más alta a la que tiene acceso, y antes va un elemento `{ "owner": { "userId", "displayName" } }` para la miga "Compartido por Diego".
- `viewer.role` es `owner`, `contribute` o `comment`, y de ahí salen los `can*`. El frontend usa los `can*` para mostrar u ocultar botones, nunca el `role` directamente.

**Tarjeta de recuerdo** (la misma en todas las listas):
```json
{
  "id": "uuid",
  "title": "Comida del domingo",
  "excerpt": "Mamá hizo mole y Diego por fin trajo a su novia. Terminamos jugando lotería has…",
  "happenedAt": "2025-11-30",
  "place": "Casa de la abuela, Toluca",
  "folder": { "id": "uuid", "path": "Familia › Cumpleaños" },
  "cover": { "mediaId": "uuid", "url": "https://…", "isAuto": true },
  "counts": { "photos": 9, "videos": 0, "audios": 0, "comments": 6, "likes": 11 },
  "access": { "mode": "inherited", "peopleCount": 5, "preview": [] },
  "createdAt": "2025-11-30T20:00:00Z"
}
```

**Campos:**
- `excerpt`: la descripción recortada en el servidor a **80 caracteres** sin cortar palabras, con "…". Si no hay descripción, `null`. La descripción completa solo viene en el detalle.
- `counts.*` solo cuenta archivos `ready`.
- `access` solo para el dueño. Los `mode` posibles son `private`, `shared`, `inherited` y `collab`; este último indica que al menos una persona tiene `contribute`.
- `folder.path` solo viene donde la tarjeta aparece fuera de su rama: recientes, línea de tiempo y compartidos.

**Orden de `sort`:**
- `recent`: `created_at desc, id desc`.
- `happened`: `happened_at desc nulls last, created_at desc, id desc`.

---

## 3. Administrar ramas

**Pantallas:** `Rama-Dialogos` (nueva rama, menú ⋯, portada, eliminar) y el estado "No se puede eliminar".

| Endpoint | Estado | Uso |
|---|---|---|
| `POST /folders` | Existe | `{ name, parentId? }`. Responde 201 con la rama. |
| `PATCH /folders/:folderId` | Existe | `{ name?, parentId? }`. Renombrar o mover. `parentId: null` la manda a la raíz. |
| `DELETE /folders/:folderId` | Existe | Responde 204. Solo si está vacía. |
| `PUT /folders/:folderId/cover` | Existe | `{ mediaId: uuid \| null }`. Elegir o quitar la portada. |
| `GET /folders/:folderId/cover-options?cursor=&limit=24` | Existe | Fotos que se pueden elegir como portada (sección 7). |

**Reglas:**
- Solo el dueño puede usar estos endpoints. Un invitado recibe 403, o 404 si no ve la rama.
- `name` debe tener entre 1 y 80 caracteres, sin espacios al inicio ni al final. Se permiten nombres repetidos, como en Drive.
- **Profundidad máxima: 10 niveles.** Al pasarla, `FOLDER_TOO_DEEP`.
- **Mover:**
  - No se puede mover una rama dentro de sí misma ni de sus subramas (`INVALID_FOLDER_MOVE`), y el destino debe ser de la misma cuenta.
  - Al mover, la rama hereda los permisos de su nuevo lugar. El frontend avisa antes de confirmar.
  - Si la rama de arriba anterior tenía como portada una foto que ya no queda dentro de ella, esa portada se limpia (vuelve a ser automática).
- **Eliminar:** con subramas o recuerdos responde `FOLDER_NOT_EMPTY` con `{ folderCount, memoryCount }`. Los permisos de la rama se borran en cascada.

**Errores nuevos:** `FOLDER_NOT_EMPTY`, `INVALID_FOLDER_MOVE`, `FOLDER_TOO_DEEP` e `INVALID_COVER`.

---

## 4. Crear y editar un recuerdo

**Pantallas:**
- `Recuerdo-Nuevo`: la ventana estilo publicación. Rama arriba, título y descripción siempre visibles, y Fotos, Fecha, Lugar y Personas ocultos hasta agregarlos.
- Editar abre la misma ventana con los datos cargados.

| Endpoint | Estado | Uso |
|---|---|---|
| `POST /memories` | Existe | Crear. Responde 201 con el detalle (sección 5). |
| `PATCH /memories/:memoryId` | Existe | Editar datos o mover de rama. |
| `DELETE /memories/:memoryId` | Existe | Responde 204. Borra en cascada y borra los objetos del storage. |
| `PUT /memories/:memoryId/mentions` | Existe | `{ personIds: uuid[] }`. Reemplaza las menciones de todo el recuerdo. |
| `PUT /memories/:memoryId/cover` | Existe | `{ mediaId: uuid \| null }`. |

**Cuerpo de `POST /memories`:**
```json
{
  "folderId": "uuid",
  "title": "Los 60 de mamá",
  "description": "Le organizamos la comida sorpresa…",
  "happenedAt": "2025-12-14",
  "place": "Casa de la abuela, Toluca",
  "mentionPersonIds": ["uuid"]
}
```

**Reglas:**
- `title` es obligatorio, de 1 a 120 caracteres.
- Opcionales:
  - `description`: hasta 5000 caracteres; vacío se guarda como `null`.
  - `happenedAt`: fecha sin hora, no futura.
  - `place`: texto de hasta 200 caracteres.
  - `emotions`: cómo se sintió quien lo sube, hasta 5 claves del catálogo de 50 emociones (`backend/src/shared/memories/emotions.ts`, por ejemplo `alegria`, `gratitud`); `[]` = sin emoción. También se cambia con `PATCH /memories/:memoryId` y lo devuelve el detalle. (Migración 17; reemplaza al antiguo `emotion` de 6 valores.)
  - `mentionPersonIds`: hasta 50.
- `folderId` debe ser una rama de mi cuenta.
- `mentionPersonIds` deben ser personas de la cuenta dueña del recuerdo. Si no, `VALIDATION_ERROR` con el campo.
- Las menciones no dan acceso ni avisan a nadie (DOMINIO).
- Solo el dueño crea, edita, mueve, menciona o borra. Los colaboradores solo suben archivos.
- `created_by_user_id` es el usuario autenticado.
- Al cambiar de rama, el recuerdo toma los permisos heredados de la nueva. Si era la portada de alguna rama de arriba anterior, esa portada se limpia.
- Borrar un recuerdo libera su espacio. Los objetos del storage se borran **después** de confirmar la transacción; si eso falla, se registra en el log y no se revierte.

**Privacidad al crear (rediseño, sección 9.1):** `POST /memories` acepta un bloque opcional `privacy` con quién ve y quién sube. Sin él, el recuerdo hereda de la rama y solo el dueño sube, como hoy.

**Subir archivos al crear:** el frontend crea el recuerdo con `POST /memories` y después pide las subidas con la sección 6. Son dos llamadas, pero el usuario lo vive como un solo paso: la ventana de subida muestra el progreso.

---

## 5. Detalle del recuerdo (`/recuerdos/[memoryId]`)

**Pantallas:** `Recuerdo` (escritorio) y `M-Recuerdo` (celular).

| Endpoint | Estado | Uso |
|---|---|---|
| `GET /memories/:memoryId` | Existe | Detalle. |
| `GET /memories/:memoryId/media?cursor=&limit=30` | Existe | Galería, ordenada por `created_at asc, id asc`. |

**Respuesta de `GET /memories/:memoryId`:**
```json
{
  "id": "uuid",
  "title": "Los 60 de mamá",
  "description": "Le organizamos…",
  "happenedAt": "2025-12-14",
  "place": "Casa de la abuela, Toluca",
  "folder": { "id": "uuid", "name": "Cumpleaños" },
  "breadcrumbs": [{ "id": "uuid", "name": "Familia" }, { "id": "uuid", "name": "Cumpleaños" }],
  "owner": { "userId": "uuid", "displayName": "Ana Ruiz", "username": "ana.ruiz", "avatarUrl": null },
  "cover": { "mediaId": "uuid", "url": "https://…", "isAuto": false },
  "mentions": [{ "personId": "uuid", "displayName": "Mamá", "avatarUrl": null }],
  "counts": { "photos": 20, "videos": 1, "audios": 0, "comments": 8, "likes": 15 },
  "likes": { "likedByMe": true, "preview": [{ "displayName": "Carmen Ruiz", "avatarUrl": null }] },
  "contributions": [{ "user": { "userId": "uuid", "displayName": "Diego Martínez", "avatarUrl": null }, "photos": 6, "videos": 0, "audios": 0 }],
  "storageBytes": 190840000,
  "access": { "inherited": { "fromFolder": { "id": "uuid", "name": "Familia" }, "peopleCount": 5 }, "direct": { "comment": 1, "contribute": 2 }, "peopleCount": 7, "preview": [] },
  "viewer": { "role": "owner", "canEdit": true, "canUpload": true, "canDeleteMedia": true, "canShare": true, "canMention": true },
  "createdAt": "…",
  "updatedAt": "…"
}
```

**Campos:**
- Solo para el dueño, y `null` para un invitado: `mentions`, `storageBytes` y `access`.
  - `mentions`: son personas de la cuenta dueña, con sus apodos privados, así que un invitado no los ve.
  - `breadcrumbs`: un invitado recibe la versión recortada de la sección 2.
- `likes.preview`: hasta 3 personas.
- `contributions`: agrupado por quien subió los archivos `ready`, primero el dueño.

**Respuesta de `GET /memories/:memoryId/media`:**
```json
{
  "items": [
    {
      "id": "uuid",
      "kind": "photo",
      "url": "https://…",
      "uploadedBy": { "userId": "uuid", "displayName": "Diego Martínez", "avatarUrl": null },
      "isCover": true,
      "counts": { "comments": 2, "likes": 4 },
      "likedByMe": false,
      "canDelete": true,
      "createdAt": "…"
    }
  ],
  "nextCursor": null
}
```
- Solo devuelve archivos `ready`.
- Las URLs se firman en lote por 1 hora.

---

## 6. Subir archivos (varios a la vez)

**Pantallas:** el tercer panel de `Recuerdo-Nuevo` ("Subiendo a…"), el botón "Agregar fotos" del detalle y el estado "Sin espacio".

**No hace falta migración.** Cada archivo es una fila en `media`, primero `pending` y luego `ready`.

| Endpoint | Estado | Uso |
|---|---|---|
| `POST /memories/:memoryId/media/uploads` | Existe | Pide permiso para subir un lote y devuelve una URL firmada por archivo. |
| `POST /media/:mediaId/complete` | Existe | Confirma que el archivo ya subió y lo pasa a `ready`. |
| `DELETE /media/:mediaId` | Existe | Borra un archivo. También sirve para cancelar uno `pending`. |

**Cuerpo de `POST /memories/:memoryId/media/uploads`:**
```json
{ "files": [{ "kind": "photo", "contentType": "image/jpeg", "sizeBytes": 3200000 }] }
```
**Respuesta (201):**
```json
{ "items": [{ "mediaId": "uuid", "path": "…", "uploadUrl": "https://…", "token": "…" }] }
```

**Reglas:**
- Pueden subir el dueño y quien tenga `contribute` en el recuerdo.
- De 1 a **20 archivos por lote**. Más, `TOO_MANY_FILES`.
- **Tipos y tamaños permitidos (v1, compatibles con el plan gratuito de Supabase):**
  - `photo`: `image/jpeg`, `image/png`, `image/webp` o `image/heic`, hasta 15 MB.
  - `audio`: `audio/mpeg`, `audio/mp4` o `audio/x-m4a`, hasta 25 MB.
  - `video`: `video/mp4` o `video/quicktime`, hasta 50 MB.

  Fuera de esto, `MEDIA_TYPE_NOT_ALLOWED` o `FILE_TOO_LARGE`, por archivo.
- **Espacio:** antes de crear las filas se llama a `plan.assertWithin(<cuenta dueña del recuerdo>, 'storage_bytes', <suma del lote>)`. Si no alcanza, `PLAN_LIMIT_REACHED` y no se crea nada.
  - Se cobra a la **cuenta dueña**, aunque suba un colaborador.
  - Los `pending` ya cuentan como usados (DOMINIO).
- Las filas se crean en una transacción con `status = pending`, `uploaded_by_user_id` y `storage_key = accounts/<accountId>/memories/<memoryId>/<mediaId>.<ext>`.
- Las URLs firmadas son para un **bucket privado nuevo `memories`**, que no es el de `avatars`.

**`POST /media/:mediaId/complete`:**
- Solo puede llamarlo quien lo subió.
- El servidor revisa en el storage que el objeto exista y que su tamaño coincida, con un margen de ±1 %.
  - Si no existe, `MEDIA_NOT_UPLOADED`.
  - Si el tamaño no coincide, se actualiza `size_bytes` con el real y se vuelve a revisar el espacio. Si se pasa, borra el archivo y responde `PLAN_LIMIT_REACHED`.
- Hacen falta métodos nuevos en `FileStorage`:
  - `stat(path): Promise<{ sizeBytes, contentType } | null>`
  - `createSignedUploadUrl` con el bucket de recuerdos, como instancia separada (`memoriesStorage`).
- Es idempotente: si ya estaba `ready`, responde lo mismo.
- Responde el objeto de la galería (sección 5).
- No avisa a nadie (ver Pendientes: `memory_updated`).

**`DELETE /media/:mediaId`:**
- Archivo `ready`: solo el dueño del recuerdo (DOMINIO: quien lo subió no puede borrarlo).
- Archivo `pending`: el dueño, o quien lo subió (cancelar una subida).
- Borra la fila y después el objeto.
- Si era la portada, la portada queda vacía por `ON DELETE SET NULL` y aplica la automática.

**Errores nuevos:** `TOO_MANY_FILES`, `MEDIA_TYPE_NOT_ALLOWED`, `FILE_TOO_LARGE` y `MEDIA_NOT_UPLOADED`.

---

## 7. Portadas (columnas ya existentes, migración `7_covers`)

**Pantallas:** el diálogo "Portada de «Familia»" en `Rama-Dialogos` y "Usar como portada…" en el menú de `Foto`.

| Endpoint | Estado | Uso |
|---|---|---|
| `PUT /memories/:memoryId/cover` | Existe | `{ mediaId \| null }`. |
| `PUT /folders/:folderId/cover` | Existe | `{ mediaId \| null }`. |
| `GET /folders/:folderId/cover-options` | Existe | Fotos que se pueden elegir. |

**Reglas:**
- Solo el dueño puede elegir portadas.
- La foto debe ser `kind = photo` y `status = ready`. Si no, `INVALID_COVER`.
- **Recuerdo:** la foto debe ser del mismo recuerdo. La base ya lo garantiza con la llave compuesta.
- **Rama:** la foto debe ser de un recuerdo que esté en la rama o en una subrama **que herede de ella**, sin cruzar una rama con `inherits_access = false`. Así la portada nunca muestra una foto privada a quien ve la rama. Lo valida el service.
- **Portada automática** cuando `cover_media_id` es `null`:
  - recuerdo: su foto `ready` más reciente;
  - rama: la foto `ready` más reciente bajo la misma regla de herencia.

  En ambos casos se responde con `isAuto: true`.
- No se reordenan fotos.

---

## 8. Comentarios y me gusta

**Pantallas:** el bloque de comentarios del detalle y el panel lateral del visor de foto (`Foto`).

| Endpoint | Estado | Uso |
|---|---|---|
| `GET /memories/:memoryId/comments?mediaId=&cursor=&limit=20` | Existe | Sin `mediaId`: todos los comentarios del recuerdo, incluidos los de sus fotos, con `media`. Con `mediaId`: solo los de esa foto. |
| `POST /memories/:memoryId/comments` | Existe | `{ body, mediaId? }`. Responde 201. |
| `DELETE /comments/:commentId` | Existe | Responde 204. Puede hacerlo quien lo escribió o el dueño del recuerdo. |
| `PUT /memories/:memoryId/like` · `DELETE /memories/:memoryId/like` | Existe | Me gusta en el recuerdo. Idempotente. Responde `{ likeCount, likedByMe }`. |
| `PUT /media/:mediaId/like` · `DELETE /media/:mediaId/like` | Existe | Me gusta en una foto. |
| `GET /memories/:memoryId/likes?mediaId=&cursor=` | Existe | Quién dio me gusta. |

**Reglas:**
- Cualquier usuario con acceso, de cualquier nivel, comenta y da me gusta.
- `body` debe tener entre 1 y 2000 caracteres, sin espacios al inicio ni al final.
- **Los comentarios no se editan**: no hay `PATCH`.
- `mediaId` debe pertenecer al recuerdo y estar `ready`.
- Orden de los comentarios: `created_at asc, id asc`, del más viejo al más nuevo, como una conversación.
- Cada comentario trae:
  - `author` (apodo y foto que el viewer le puso en sus Personas si lo tiene guardado, o su perfil público de `users` como fallback; nunca apodos privados de terceros);
  - `media: { id, thumbUrl } | null`;
  - `canDelete`.
- Los me gusta usan los únicos parciales que ya existen en `reactions`.

**Me gusta en comentarios:** el diseño muestra un ❤ en cada comentario, pero la tabla `reactions` no tiene `comment_id`. Ver Pendientes.

---

## 8.1 Reacciones múltiples y acciones rápidas en la galería (rediseño)

Estado: **En curso en el código (sin commit).** La base de datos está en la migración 17 y la API ya acepta `kind`; faltan los conteos por archivo de la galería y la pantalla. Tableros: `Galeria-Reacciones` y `M-Galeria-Reacciones`, sección del lienzo "Dandays nuevo · Reacciones en la galería y Avisos «Enviadas»".

**Tipos de reacción** (`reaction_kind`):

| Valor | Emoji | Etiqueta |
|---|---|---|
| `like` | 👍 | Me gusta (los «me gusta» actuales quedan como este) |
| `love` | ❤️ | Me encanta |
| `haha` | 😂 | Me divierte |
| `sad` | 😢 | Me entristece |
| `wow` | 😮 | Me asombra |

**Reglas:**
- **Una reacción por persona** en cada recuerdo y en cada foto. Elegir otra la cambia; tocar la misma la quita.
- Quién puede reaccionar no cambia: cualquier usuario con acceso, de cualquier nivel.
- En comentarios todavía no hay reacciones (sigue en Pendientes).

**Base de datos: ya escrita en la migración `17_emotions_reactions_independent_covers`** (pendiente de `prisma migrate deploy`; la misma migración trae `memories.emotions` y las portadas independientes):
1. `ALTER TYPE "reaction_kind" ADD VALUE` para `'love'`, `'haha'`, `'sad'` y `'wow'`. Los valores nuevos no se usan dentro de esa migración, así que pueden ir en la misma transacción.
2. Se borran los únicos parciales `reactions_memory_user_kind_key` y `reactions_media_user_kind_key` (que incluían `kind` y permitían las 5 reacciones a la vez) y se crean `reactions_memory_user_key (memory_id, user_id) WHERE media_id IS NULL` y `reactions_media_user_key (media_id, user_id) WHERE media_id IS NOT NULL`.
   - Los datos actuales son todos `like`, así que no hay choques.

**Endpoints (en curso en el código, sin commit: se reutilizan las rutas `…/like`):**

| Endpoint | Uso |
|---|---|
| `PUT /memories/:memoryId/like` · `DELETE /memories/:memoryId/like` | Body opcional `{ kind }` (por defecto `like`). Crea o cambia la reacción al recuerdo. `DELETE` la quita. Idempotentes. |
| `PUT /media/:mediaId/like` · `DELETE /media/:mediaId/like` | Igual, en una foto, video o audio. |
| `GET /memories/:memoryId/likes?mediaId=&cursor=&limit=` | Quién reaccionó; cada item trae `kind`. Para las pestañas por tipo del diálogo «Reacciones» se filtra en el frontend, o se agrega `kind` al query (ver Pendientes). |

**Estado que devuelven el `PUT` y el `DELETE`** (y el detalle del recuerdo, que gana `myReaction` y `reactionCounts`):
```json
{ "likeCount": 15, "likedByMe": true, "myReaction": "love", "reactionCounts": { "like": 6, "love": 5, "haha": 3, "sad": 0, "wow": 1 } }
```
- La pantalla calcula los hasta 3 emojis más usados a partir de `reactionCounts`; los empates se resuelven en el orden de la tabla.
- `myReaction` es `null` si no reaccioné. `likeCount` es el total de reacciones de cualquier tipo.
- **Falta para la galería:** que cada archivo de `GET /memories/:memoryId/media` (o de la galería del detalle) traiga `myReaction`, `reactionCounts` y `commentCount`, para pintar la píldora de cada miniatura sin una llamada por foto.

**Comentario rápido desde la miniatura:** usa el endpoint que ya existe, `POST /memories/:memoryId/comments` con `mediaId`, y `GET …/comments?mediaId=&limit=2` para mostrar los últimos dos. No hay endpoint nuevo.

**Avisos:** `memory_liked` se mantiene como tipo. En el código actual solo se avisa al **crear** una reacción, no al cambiarla ni al quitarla, con la misma ventana antispam de 24 horas, y el aviso no dice el tipo. Propuesta: que su `payload` gane `kind` para que el texto sea «‹Actor› reaccionó con ❤️ a «‹título›»». Ver Pendientes.

---

## 9. Compartir

> **Rediseño pendiente para recuerdos:** la parte de recuerdo de esta sección se reemplaza por la **sección 9.1** (Privacidad y Compartir separados). El diálogo de rama no cambia.

**Pantallas:** `Compartir`, con dos diálogos: rama y recuerdo.

| Endpoint | Estado | Uso |
|---|---|---|
| `GET /folders/:folderId/access` | Existe | Quién la ve: lo agregado aquí y lo heredado. |
| `PUT /folders/:folderId/access` | Existe | Reemplaza los permisos propios y la herencia. |
| `GET /memories/:memoryId/access` | Existe | Igual, en el recuerdo. |
| `PUT /memories/:memoryId/access` | Existe | Igual, con nivel por persona. |

**Respuesta de `GET /folders/:folderId/access`:**
```json
{
  "inheritsAccess": true,
  "parent": { "id": "uuid", "name": "Familia" },
  "direct": [
    { "target": { "type": "person", "id": "uuid", "displayName": "Pau Ramírez", "avatarUrl": null, "linked": true }, "level": "comment" },
    { "target": { "type": "tag", "id": "uuid", "name": "primos", "personCount": 4, "linkedCount": 3 }, "level": "comment" }
  ],
  "inherited": [
    { "fromFolder": { "id": "uuid", "name": "Familia" }, "target": { "type": "person", "id": "uuid", "displayName": "Mamá", "avatarUrl": null, "linked": true }, "level": "comment" }
  ]
}
```

**Cuerpo de `PUT /folders/:folderId/access`:**
```json
{ "inheritsAccess": true, "grants": [{ "personId": "uuid" }, { "tagId": "uuid" }] }
```

**Cuerpo de `PUT /memories/:memoryId/access`:**
```json
{ "grants": [{ "personId": "uuid", "level": "contribute" }, { "tagId": "uuid", "level": "comment" }] }
```

**Reglas** (DOMINIO y los CHECK de `access_grants`):
- Solo el dueño puede ver o cambiar los permisos.
- Las personas y etiquetas deben ser de la cuenta dueña del recurso. La base ya lo garantiza con llaves compuestas.
- En una rama, todo es `comment`.
- En un recuerdo:
  - las personas pueden tener `comment` o `contribute`;
  - las etiquetas, solo `comment`; si no, `VALIDATION_ERROR`.
- `PUT` **reemplaza el conjunto completo**, en una transacción: borra los que ya no vienen, inserta los nuevos y actualiza los que cambiaron de nivel.
- El interruptor de herencia (`inheritsAccess`) solo existe en ramas. En una rama de primer nivel no tiene efecto, porque no hay nada arriba.
- Se puede compartir con una persona sin cuenta. Verá el contenido cuando se vincule, y la respuesta lo indica con `linked: false`.
- Hasta 100 permisos por recurso. Más, `VALIDATION_ERROR`.
- **Colaborar sin invitación aparte:** se da `contribute` directo y la persona recibe un aviso. No hay paso de aceptar (ver Decididas).

**Avisos al guardar:**
- Se calcula **a quién se le agregó acceso**: los usuarios vinculados que antes no veían el recurso y ahora sí, incluidos los que llegan por etiqueta.
- A cada uno le llega **un solo** aviso, a través de `NotificationsPublisher`:
  - `folder_shared` `{ actorUserId, folderId }`: te compartieron una rama.
  - `memory_shared` `{ actorUserId, memoryId }`: te compartieron un recuerdo con `comment`.
  - `memory_collaboration_invited` `{ actorUserId, memoryId }`: te dieron `contribute`. Esto incluye a quien antes tenía `comment` y ahora tiene `contribute`.
  - `memory_media_added` `{ actorUserId, memoryId, photos, videos, audios }`: alguien más subió fotos, videos o audios a un recuerdo de tu cuenta. Se agrupa en un solo aviso por recuerdo y actor mientras siga sin leer (ventana de 60 minutos). Detalle en `docs/contratos/AVISOS.md`, sección 2.1.
- No se avisa al quitar el acceso ni al dueño.
- Si una persona llega por varios caminos, recibe un solo aviso.
- Al leer los avisos (`GET /notifications`), si el acceso ya se quitó o el recurso se borró, el aviso se devuelve con `target.kind = "unavailable"` y sin título.
- Rutas en el frontend: `folder_shared` lleva a `/recuerdos/ramas/[folderId]`; los otros dos, a `/recuerdos/[memoryId]`.

---

## 9.1 Privacidad y Compartir del recuerdo (rediseño)

Estado: **Diseñado; el código actual tiene el comportamiento anterior** (sección 9 + `docs/contratos/ENLACE_PUBLICO.md`). Tableros del lienzo, sección "Dandays nuevo · Recuerdo: Privacidad y Compartir separados": `Privacidad-Recuerdo`, `M-Privacidad-Recuerdo`, `Privacidad-Recuerdo-Dialogos`, `Recuerdo-Acciones`, `Compartir-Recuerdo`, `M-Compartir-Recuerdo` y `Recuerdo-Nuevo-Privacidad`.

**Qué cambia respecto a lo implementado:**

| Hoy | Después |
|---|---|
| «Privacidad» y «Compartir» abren el mismo diálogo de quién lo ve. | **Privacidad** decide quién ve y quién sube. **Compartir** solo envía el enlace y el QR. |
| El recuerdo siempre hereda de su rama y se le suman permisos. | Cinco opciones excluyentes para ver y cinco para subir (abajo). «Solo yo» y «Solo algunos» **cortan** la herencia. |
| El interruptor «Enlace público y QR» vive en Compartir. | «Público» es una opción de Privacidad. Compartir conserva el QR, copiar, descargar, imprimir, crear enlace nuevo y desactivar. |
| Nuevo recuerdo solo muestra un texto informativo de privacidad. | Nuevo recuerdo tiene una fila «Privacidad» que abre el mismo selector. Se guarda al crear. |
| Las etiquetas solo pueden ver y comentar. | Las etiquetas también pueden subir (ver Pendientes: hay que quitar un CHECK). |

**Lo que no cambia:** el diálogo Compartir de una **rama** (sección 9), la página pública `/r/[token]` y los endpoints de `public-link` (los sigue usando el diálogo Compartir).

### Opciones

**¿Quién puede ver?** (`memories.view_mode`):

| Valor | Etiqueta | Quién ve dentro de Dandays |
|---|---|---|
| `only_me` | Solo yo | Nadie más. |
| `inherit` | Heredar de la rama | Quien ve la rama (cadena de `inherits_access`, como hoy), **más** las personas o etiquetas sumadas aquí («Agregar a alguien más»). Es el comportamiento actual y el valor por defecto. |
| `contacts` | Todos mis contactos | Toda persona de mi lista con `linked_user_id`. Se calcula **al leer**: quien vincule después, lo verá. |
| `selected` | Solo algunos | Solo las personas o etiquetas elegidas aquí. No hereda de la rama. |
| — | Público (todos con el enlace o QR) | **No es un valor de `view_mode`.** Es un enlace activo en `memory_public_links`. Al elegirlo, la pantalla pide además «Dentro de Dandays lo ven» (uno de los 4 valores de arriba; por defecto `contacts`), que es a lo que vuelve el recuerdo al quitar el enlace. |

**¿Quién puede subir fotos, videos o audios?** (`memories.upload_mode`):

| Valor | Etiqueta | Quién sube |
|---|---|---|
| `only_me` | Solo yo | Nadie más. Valor por defecto. |
| `inherit` | Heredar de la rama | Quien puede subir en la rama. **Hoy nadie:** las ramas solo dan `comment`, así que equivale a «Solo yo» hasta que las ramas tengan su propia sección de subir. La pantalla lo dice («En «Cumpleaños» hoy solo tú subes»). |
| `contacts` | Todos mis contactos | Toda persona vinculada de mi lista. |
| `selected` | Solo algunos | Las personas o etiquetas elegidas aquí. |
| — | Cualquiera con cuenta desde el QR | **Próximamente.** Es el `access_mode = 'contribute'` del enlace público; la API lo sigue rechazando con `PUBLIC_LINK_MODE_UNAVAILABLE`. |

### Regla de consistencia: quien sube siempre ve

- **Lectores efectivos = los de `view_mode` ∪ los de `upload_mode`.** El servidor los une solo: no hace falta repetir a alguien en las dos listas.
- Con `upload_mode = selected`, las personas que suben aparecen en la pantalla dentro de «Solo algunos» como fila fija «Sube · también ve». Para quitarlas de ver, primero se quitan de subir.
- Con `upload_mode = contacts`, `view_mode` debe ser `contacts` (o «Público» con base `contacts`). Si llega otro valor, `VALIDATION_ERROR` en `viewMode`. La pantalla bloquea las opciones más privadas con el motivo «Quien puede subir también ve: elige «Todos mis contactos» o «Público»».
- Con `upload_mode = inherit`, quien sube en la rama también ve el recuerdo aunque `view_mode` sea más privado (hoy no hay nadie así).

### Base de datos (migración `18` o la siguiente libre)

- Enum `memory_view_mode`: `only_me`, `inherit`, `contacts`, `selected`.
- Enum `memory_upload_mode`: `only_me`, `inherit`, `contacts`, `selected`.
- `memories.view_mode memory_view_mode NOT NULL DEFAULT 'inherit'`.
- `memories.upload_mode memory_upload_mode NOT NULL DEFAULT 'only_me'`.
- **Relleno en la misma migración** (no cambia el acceso de nadie):
  - `view_mode = 'inherit'` para todos los recuerdos existentes;
  - `upload_mode = 'selected'` si el recuerdo tiene algún `access_grants.level = 'contribute'`; si no, `only_me`.
- `access_grants` no cambia de forma: `comment` es la lista de «ver» (extras de `inherit` o lista de `selected`) y `contribute` es la lista de «subir».
- **Los permisos se guardan aparte de las opciones.** Cambiar de opción no borra a nadie de la lista: si vuelves a «Solo algunos», las personas siguen ahí. Solo cuentan las listas que aplican a la opción elegida.
- **Pendiente de aprobar:** quitar el CHECK que hoy limita las etiquetas a `comment`, para que una etiqueta pueda subir.

### `AccessResolver`

`resolve(userId, { memoryId })` calcula, para quien no es dueño:
- **Puede subir** si:
  - `upload_mode = contacts` y el usuario es una persona vinculada de la cuenta, o
  - `upload_mode = selected` y tiene un `contribute` directo (por persona o etiqueta), o
  - `upload_mode = inherit` y la rama le da subir (hoy, nunca).
- **Puede ver** si puede subir, o si:
  - `view_mode = inherit`: la regla actual (rama, ramas de arriba y permisos directos);
  - `view_mode = contacts`: es una persona vinculada de la cuenta;
  - `view_mode = selected`: tiene un permiso directo del recuerdo, de cualquier nivel;
  - `view_mode = only_me`: nunca.
- El rol resultante sigue siendo `contribute` o `comment`, y el resto del sistema no cambia. `filterAccessible` necesita la misma lógica en lote: «Compartidos conmigo», búsqueda, línea de tiempo y «Un día como hoy».
- El enlace público **no** da acceso dentro de la app: solo sirve en `/r/[token]`.

### Endpoints

| Endpoint | Estado | Uso |
|---|---|---|
| `GET /memories/:memoryId/access` | Existe · cambiar | Nueva forma de la respuesta (abajo). |
| `PUT /memories/:memoryId/access` | Existe · cambiar | Nuevo cuerpo. Reemplaza las dos listas y las dos opciones en una transacción, y crea o revoca el enlace público. |
| `POST /memories` | Existe · cambiar | Gana el bloque opcional `privacy`. |
| `GET /memories/:memoryId` | Existe · cambiar | `access` (solo dueño) gana `viewMode`, `uploadMode` e `isPublic` para el botón «Privacidad». |
| `GET/PUT/DELETE /memories/:memoryId/public-link`, `POST …/rotate` | Existe | Sin cambios. Los usa Compartir. |

**Respuesta de `GET /memories/:memoryId/access`:**
```json
{
  "viewMode": "inherit",
  "uploadMode": "selected",
  "public": { "active": false, "link": null },
  "inherited": { "fromFolder": { "id": "uuid", "name": "Familia › Cumpleaños" }, "count": 5, "preview": [ { "type": "person", "id": "uuid", "displayName": "Mamá", "avatarUrl": null, "linked": true } ] },
  "viewGrants": [ { "target": { "type": "person", "id": "uuid", "displayName": "Sofía", "avatarUrl": null, "linked": true } } ],
  "uploadGrants": [ { "target": { "type": "person", "id": "uuid", "displayName": "Diego", "avatarUrl": null, "linked": true } } ],
  "contactsCount": 23,
  "effective": { "viewers": 8, "uploaders": 2 }
}
```
- `inherited` va siempre, para que la pantalla diga qué pasaría al elegir «Heredar».
- `effective` cuenta usuarios distintos con cuenta, ya unidos (ver ∪ subir).

**Cuerpo de `PUT /memories/:memoryId/access`:**
```json
{
  "viewMode": "selected",
  "uploadMode": "selected",
  "viewGrants": [ { "personId": "uuid" }, { "tagId": "uuid" } ],
  "uploadGrants": [ { "personId": "uuid" } ],
  "public": false
}
```
- Se reemplaza el cuerpo anterior `{ grants: [{ …, level }] }`. Frontend y backend se publican juntos, así que no hace falta mantener las dos formas.
- `public: true` crea el enlace si no hay uno activo, en la misma transacción. `public: false` revoca el activo. Al quitarlo, el recuerdo se queda con el `viewMode` enviado.
- Validaciones:
  - la regla de consistencia de arriba;
  - personas y etiquetas de la cuenta dueña;
  - hasta 100 permisos en total;
  - una persona en `uploadGrants` no necesita estar en `viewGrants`.
- Avisos: igual que hoy, a quien **gana** acceso. Llega `memory_shared` si solo ve y `memory_collaboration_invited` si puede subir. Para `contacts`, ver Pendientes.

**Bloque opcional `privacy` en `POST /memories`:** tiene la misma forma que el cuerpo de `PUT …/access`. Si no se envía, se usa `{ viewMode: "inherit", uploadMode: "only_me", viewGrants: [], uploadGrants: [], public: false }`, que es el comportamiento de hoy. El recuerdo, sus permisos y, si aplica, el enlace se crean en una sola transacción. Los avisos salen después de confirmar.

**Mover de rama:** con `view_mode = inherit` cambia quién lo ve, como hoy. Con los otros valores no cambia nada.

---

## 10. Compartidos conmigo

**Pantallas:** `Compartidos` y el estado vacío.

| Endpoint | Estado | Uso |
|---|---|---|
| `GET /shared?cursor=&limit=10` | Existe | Grupos por quién compartió, con sus primeras 4 tarjetas. |
| `GET /shared/:ownerUserId?cursor=&limit=20` | Existe | Todo lo que esa persona me compartió ("Ver todo"). |

**Respuesta de `GET /shared`:**
```json
{
  "groups": [
    {
      "owner": { "userId": "uuid", "displayName": "Diego Martínez", "username": "diegomtz", "avatarUrl": null, "myLabel": "Hermano" },
      "folderCount": 1,
      "memoryCount": 3,
      "items": [
        { "type": "folder", "folder": { "id": "uuid", "name": "Partidos de los domingos", "memoryCount": 14, "cover": null }, "myLevel": "comment" },
        { "type": "memory", "memory": { "…tarjeta de la sección 2 sin access…": true }, "myLevel": "contribute" }
      ]
    }
  ],
  "nextCursor": null
}
```

**Qué entra en un grupo:**
- Las **ramas más altas** que me compartieron, es decir, las que tienen un permiso que me alcanza.
- Los **recuerdos con permiso directo** que no estén ya dentro de una rama que me compartieron.
- No se muestran las subramas por separado: se ven entrando a la rama.

**Otros campos y reglas:**
- `myLabel`: el parentesco o apodo con que yo tengo guardado al dueño, si lo tengo en mis personas.
- Orden de los grupos: por la actividad más reciente (el último permiso o recuerdo nuevo).
- Al entrar a una rama compartida se usan los mismos endpoints de las secciones 2 y 5, con los permisos del invitado.

---

## 11. Línea de tiempo (vista de prueba)

**Pantalla:** `Linea-Tiempo`.

| Endpoint | Estado | Uso |
|---|---|---|
| `GET /memories/years?folderId=` | Existe | `[{ year, count }]`, para las pestañas de año. |
| `GET /memories?sort=happened&year=&folderId=&cursor=&limit=20` | Existe | Tarjetas de la sección 2 con `folder.path`. |

**Reglas:**
- Solo para mis recuerdos.
- `folderId` filtra la rama **y sus subramas**.
- Si un recuerdo no tiene `happenedAt`, se usa la fecha de `created_at` para agruparlo, y viene `happenedAtIsEstimated: true`.
- El frontend agrupa por mes.

---

## 12. Recuerdos con una persona (pendiente del contrato de Personas)

`GET /persons/:personId/memories?sharedBy=all|me|them&cursor=` usa las tarjetas de este módulo:
- `me`: mis recuerdos donde esa persona está mencionada.
- `them`: si la persona está vinculada, los recuerdos de su cuenta a los que tengo acceso (sección 0).
- `all`: los dos, ordenados por `happened`.

---

## 12.1 Un día como hoy (pantalla Hoy)

**Estado:** implementado.

| Endpoint | Estado | Uso |
|---|---|---|
| `GET /memories/on-this-day?date=YYYY-MM-DD&exclude=` | Nuevo | Bloque «Un día como hoy». |

**Respuesta:** `{ match, emptyReason, items: [{ card, yearsAgo, isMine, owner }] }`. `card` es la tarjeta de la sección 2.

**Reglas:**
- `date` lo manda el cliente (su día de hoy). El servidor nunca calcula la zona horaria.
- Busca en mis recuerdos y en los compartidos conmigo (misma regla de acceso que la sección 0). Solo cuenta recuerdos con `happenedAt`.
- Orden de búsqueda, siempre en años anteriores:
  1. `day`: mismo día y mes. Un 29 de febrero se muestra el 28 en años no bisiestos.
  2. `week`: a 7 días o menos de la fecha, también cruzando el año nuevo. El más cercano primero.
  3. `random`: uno al azar. `exclude` evita repetir el que ya se ve («Mostrar otro»).
  4. `none`: `emptyReason` es `no_memories` (no hay recuerdos con fecha) u `only_this_year` (todos son de este año).
- Máximo 12 recuerdos. El frontend los agrupa por `yearsAgo` en chips («Hace 1 año»).
- Hoy carga los ids con fecha de todas las cuentas a las que tengo acceso y filtra en memoria. Si crece, mover el filtro de mes y día a SQL.

---

## 13. Lo que hay que agregar en la base

**Migración `8_memories`:**

| Cambio | Por qué |
|---|---|
| `memories.place varchar(200) null` | Lugar en texto libre. Mejor que guardarlo en `extra`, para validarlo y consultarlo. |
| `NotificationType` + `folder_shared`, `memory_shared`, `memory_collaboration_invited` | Avisos de la sección 9. `ALTER TYPE ... ADD VALUE` no se puede deshacer. |
| Índice `memories (account_id, created_at desc, id desc)` | Recientes y orden `recent`. |
| Índice `memories (folder_id, created_at desc, id desc)` | Recuerdos de una rama. |
| Índice `memories (account_id, happened_at desc)` | Línea de tiempo y orden `happened`. |
| Índice `media (memory_id, created_at, id) WHERE status = 'ready'` | Galería, conteos y portada automática. Es parcial: SQL a mano. |
| Índice `folders (account_id, parent_id)` | Ramas de un nivel. |
| CHECK `char_length(trim(title)) between 1 and 120`; `folders.name` entre 1 y 80 | Igual que en las validaciones. |

**Supabase (no es migración; agrégalo a `docs/SUPABASE.md`):**
- Bucket **`memories`**, privado.
- Límite por archivo: el mayor de la sección 6.
- Tipos permitidos: los de la sección 6.
- Revisar el límite de tamaño por archivo del plan de Supabase: en el plan gratuito el máximo global es menor que 500 MB.

**Lo que ya existe y basta:** `folders` (incluidos `parent_id`, `inherits_access` y `cover_media_id`), `memories` (incluidos `happened_at` y `cover_media_id`), `media` (con `kind`, `status` y `size_bytes`), `mentions`, `comments`, `reactions`, `access_grants` (con sus CHECK y únicos) y el cálculo de `storage_bytes` en `PlanEntitlements`.

---

## Orden sugerido de implementación

1. **`shared/access`**: `AccessResolver`, con pruebas de herencia, del corte con `inherits_access = false`, de etiquetas y de personas sin vincular.
2. **Migración `8_memories`** y el bucket `memories`.
3. **Módulo `folders`**: listar, detalle, crear, renombrar, mover, borrar.
4. **Módulo `memories`**: crear, detalle, editar, mover, borrar, menciones y listas.
5. **Módulo `media`**: subidas por lote, `complete`, galería, borrar, y portadas.
6. Comentarios y me gusta.
7. Compartir y sus avisos.
8. Compartidos conmigo.
9. Línea de tiempo y recuerdos con una persona.

Cada módulo sigue el patrón actual: `routes`, `controller`, `service` con un repositorio por interfaz, `schemas` con Zod y el registro en `app.ts`. Al terminar, se regenera `openapi.json`.

---

## Decididas

- Navegación por ramas como Drive. "Compartidos conmigo" va agrupado por quién compartió, sin mostrar su árbol de ramas.
- Portada elegible en ramas y recuerdos, sin reordenar fotos.
- El recuerdo se crea primero y los archivos se suben después; se pueden subir varios a la vez.
- Los comentarios no se editan.
- El dueño puede borrar cualquier archivo; quien lo subió, no.
- Comentarios y me gusta, en el recuerdo y en cada foto, entran en la primera versión. «Me gusta» en comentarios se deja para v2 (anotado en `PENDIENTES_POR_APROBAR.md`).
- Quién borra comentarios: el autor del comentario o el dueño del recuerdo.
- Límites por archivo v1: `15 MB` foto, `25 MB` audio, `50 MB` video (compatible con Supabase Storage gratuito).
- En el diálogo de compartir, cada persona tiene "Ve y comenta" o "Sube fotos" directo al guardar, y le llega un aviso (sin paso de aceptar).

## Pendientes

- **Privacidad del recuerdo (sección 9.1), por decidir:**
  - **Etiquetas que suben:** hay que quitar el CHECK de `access_grants` que hoy limita las etiquetas a `comment`. Recomendado: sí.
  - **Avisos con «Todos mis contactos»:** ¿se avisa a cada contacto al elegirlo, y a quien se vincule después? Recomendado: no avisar (podrían ser decenas); el recuerdo aparece en su «Compartidos conmigo».
  - **Subir en ramas:** para que «Heredar de la rama» en subir signifique algo, las ramas necesitarían su propia sección de subir (hoy solo dan `comment`). Recomendado: llevar el mismo diálogo de Privacidad a las ramas en una segunda etapa.

- **Recuerdos sueltos sin rama:** hoy `memories.folder_id` es obligatorio.
- **Lugar con Google Maps:** por ahora es texto libre en `place`.
- **Reacciones (sección 8.1):** ¿renombrar el tipo de aviso `memory_liked` a `memory_reacted`? Recomendado: mantener `memory_liked` y agregar `kind` al `payload`, porque `ALTER TYPE` no deja borrar valores.
- **Me gusta en comentarios (v2):** agregar `comment_id` a `reactions` con su único parcial y CHECK.
- **Videos grandes (> 50 MB, hasta 500 MB) + subida reanudable (TUS):** al subir a Supabase Pro o migrar a AWS S3.
- **Miniaturas:** hoy se firma la foto original. Las alternativas son las transformaciones de imagen de Supabase o un proceso aparte.
- **Limpieza de archivos `pending` abandonados** (ya está en "Para después").
- **Aviso `memory_updated`** cuando alguien sube fotos a un recuerdo compartido, agrupado para no mandar uno por cada foto.
- **"Subir otra imagen"** como portada de una rama.
