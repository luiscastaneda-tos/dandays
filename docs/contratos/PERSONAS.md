# Contrato · Personas, red y vínculos

Estado: **implementado en Personas, Etiquetas, Avisos, Solicitudes de vínculo e Invitaciones por correo**. Solo quedan pendientes la **vista de red** (`GET /persons/graph`) y los **recuerdos con una persona** (`GET /persons/:personId/memories`), que dependen del módulo de Recuerdos.

- **Nuevo**: no existe.
- **Existe · cambiar**: el endpoint ya está en `backend/openapi.json`, pero le falta lo que se indica.
- **Existe**: se usa tal como está.

Diseños: lienzo Design, sección "Dandays nuevo · Personas y navegación" (https://claude.ai/artifact/XnWLsiA3RgE2ngLdHZhCyh).

Reglas generales para todos los endpoints:
- Viven bajo `/api/v1`.
- Llevan `auth: true` y `account: true`: el `accountId` sale del middleware, nunca del cliente.
- Los errores van al catálogo con un mensaje claro.
- Las fotos se devuelven como URL firmada o `null`. Si Storage falla, se devuelve `null` y no un 500.

---

## 1. Navegación y menú de cuenta

**Pantallas:**
- Barra izquierda en escritorio: logo, avisos, Hoy, Personas y Recuerdos; abajo, tu nombre y @usuario.
- Barra de abajo en celular: Hoy, Personas, Recuerdos y Tú.
- Menú de cuenta: desplegable en escritorio y hoja desde abajo en celular.

**Cómo funciona:**
- El nombre, el @usuario, la foto, el plan y el espacio usado salen del perfil global (`useProfile()`), que ya se carga en el layout. El menú no hace peticiones nuevas.
- La campana muestra un badge numérico (`1..9+`) si hay avisos sin leer. Se consulta cada 5 minutos.
- "Mejorar" lleva a la membresía.
- "Cerrar sesión" usa la ruta que ya existe.

| Endpoint | Estado | Uso |
|---|---|---|
| `GET /me` | Existe | Nombre, @usuario, foto, plan y espacio. |
| `GET /notifications/unread-count` | Existe | `{ count }` para el badge de la campana. Pertenece al módulo de notificaciones. |

**Estados de la interfaz:**
- Si falla el conteo de avisos, la campana se muestra sin punto. No se muestra error.

---

## 2. Personas · cuadrícula (`/personas`)

**Pantallas:** listado en escritorio y en celular.

**Cómo funciona:**
- Hay una búsqueda por apodo, nombre o @usuario, con espera de 300 ms entre teclas.
- El filtro Todas / Con cuenta / Sin cuenta muestra conteos que salen de `summary`.
- Los chips de etiqueta (`tagId`) muestran cuántas personas tiene cada una.
- Cada tarjeta muestra foto o iniciales, nombre visible, parentesco, "@usuario" si está vinculada o "Sin cuenta", y sus etiquetas.
- "Ver más personas" pide la página siguiente.
- El filtro y la búsqueda viven en la URL (`?q=&tag=&cuenta=`) para que el botón de volver y los enlaces funcionen.
- "Administrar etiquetas" abre la gestión de etiquetas: renombrar y borrar.

| Endpoint | Estado | Uso |
|---|---|---|
| `GET /persons?q=&tagId=&linked=&limit=&cursor=` | Existe | Incluye `pendingLink`, orden estable, búsqueda por `@usuario`/nombre y avatares firmados en lote. |
| `GET /tags` | Existe | Chips de etiquetas con `personCount`. |
| `PATCH /tags/:tagId`, `DELETE /tags/:tagId` | Existe | Administrar etiquetas. |

**Cambios en `GET /persons`:**
- **Orden estable (listo):** ordena por `createdAt desc, id desc`.
- **Búsqueda (listo):** `q` busca en `fullName`, `nickname`, `relationship` y también en el `username` y el `displayName` del usuario vinculado.
- **Fotos (listo):** `avatarUrl` y `linkedUser.avatarUrl` vienen firmadas en lote (TTL 6 h, degradando fallos de Storage a `null`).
- **Vinculación pendiente (con `person_link_requests`):** agregar `pendingLink: { linkRequestId, toUser: { username, displayName }, sentAt } | null` (ver la sección 6).

**Estados de la interfaz:**
- Cargando: tarjetas esqueleto.
- Aún no hay personas: mensaje y botón "Agregar persona".
- Sin resultados con los filtros: mensaje y botón "Quitar filtros".
- Error: mensaje y botón "Reintentar".
- Cargando la página siguiente: el botón "Ver más" muestra que está cargando.

---

## 3. Personas · vista de red (`/personas?vista=red`)

> Contrato detallado en `docs/contratos/RED.md` (respuesta completa, regla con `show_network`, consulta sugerida y pruebas). Esta sección queda como resumen.

**Pantalla:** vista de red en escritorio. En celular se abre en pantalla completa con zoom.

**Cómo funciona:**
- Tú vas al centro y tus personas alrededor, con foto, nombre visible y parentesco.
- Una persona vinculada lleva palomita y línea continua. Una sin cuenta lleva borde y línea punteados.
- Las líneas moradas unen a dos de tus personas que también están conectadas entre ellas en Dandays.
- **Solo hay una capa:** nunca aparece alguien que no esté en tu lista.
- Al tocar a alguien se resaltan sus líneas, y el panel derecho muestra con quién de tu gente está conectado, más un enlace a su perfil.
- Los chips de etiqueta también filtran la red.

| Endpoint | Estado | Uso |
|---|---|---|
| `GET /persons/graph?tagId=` | **Nuevo** | Nodos y conexiones de la red. |

Respuesta:
```json
{
  "me": { "displayName": "Ana Ruiz", "avatarUrl": null },
  "nodes": [
    { "personId": "uuid", "displayName": "Diego", "relationship": "Hermano", "avatarUrl": null, "linked": true }
  ],
  "edges": [
    { "fromPersonId": "uuid", "toPersonId": "uuid" }
  ]
}
```

**Regla de las conexiones:**
1. Sea U el conjunto de usuarios vinculados a mis personas.
2. Existe una conexión entre mis personas A y B solo por **intersección**: el usuario de A tiene vinculada a B **y** el usuario de B tiene vinculada a A (si alguno borró al otro de su lista, la arista no aparece).
3. Se calcula solo dentro de U y nunca devuelve usuarios fuera de mi lista.
4. Sin `userId` en la respuesta: solo `personId` de mi cuenta.

**Límites:**
- La red se arma con hasta 150 personas.
- Si hay más, el resultado trae `truncated: true` y la interfaz sugiere filtrar por etiqueta.

**Privacidad:** implementado en `docs/contratos/PRIVACIDAD.md` y `docs/contratos/RED.md`: la conexión solo se muestra si los dos usuarios tienen `show_network = true`.

**Estados de la interfaz:**
- Cargando: círculo esqueleto.
- Sin personas: el mismo mensaje que la cuadrícula.
- Sin conexiones entre ellos: la red se ve solo con tus líneas. No es un error.
- Error: mensaje y botón "Reintentar".

---

## 4. Perfil de persona (`/personas/[personId]`)

> **Relaciones (implementado):** el perfil incluye la tarjeta «Relaciones de ‹persona›» en Lista (top 5 + «Ver más») y la pestaña «Red de ‹persona›» en la columna principal de escritorio (y pestaña «Relaciones» en celular), una red privada y manual entre personas de mi lista (papá, hermana, mascota…). Es distinta de la vista de red (§3) y de `persons.relationship`. Contrato: `docs/contratos/RELACIONES_PERSONAS.md`.

**Pantallas:**
- Perfil con cuenta en escritorio.
- Perfil sin cuenta en celular.
- Recuerdos llenos y vacíos.

**Cómo funciona:**
- La cabecera muestra foto con lápiz, nombre visible, parentesco, cumpleaños y etiquetas, más los botones "Editar" y "Nuevo recuerdo con…".
- El bloque "Datos de…" muestra:
  - con cuenta: su nombre real, su @usuario y "Conectados";
  - sin cuenta: "Sin cuenta", con los botones "Vincular con su usuario" e "Invitar por correo";
  - y en los dos casos: nombre completo (`fullName`), apodo (`nickname`), parentesco, cumpleaños, etiquetas y fecha en que lo agregaste.
- **Recuerdos con la persona:** cada tarjeta dice quién lo compartió ("Lo compartiste tú" / "Lo compartió Diego") y lleva fecha y portada. El filtro es Todos / Tuyos / De Diego, con conteos.

| Endpoint | Estado | Uso |
|---|---|---|
| `GET /persons/:personId` | Existe | Devuelve `Person` (`fullName`, `displayName`, `avatarUrl` firmada y `pendingLink`; 404 si no existe o es de otra cuenta). |
| `GET /persons/:personId/memories?sharedBy=all\|me\|them&cursor=&limit=` | **Nuevo** | Recuerdos con esa persona. |

**Forma de `Person` (`GET /persons`, `GET /persons/:personId`, `POST /persons`, `PATCH /persons/:personId`):**
- Incluye `fullName: string | null` (máx. 80 caracteres) y `nickname: string | null` (máx. 50).
- Precedencia de `displayName`: `nickname ?? fullName ?? linkedUser.displayName`.

Respuesta de `GET /persons/:personId/memories`:
```json
{
  "items": [
    {
      "memoryId": "uuid",
      "title": "Final del torneo",
      "happenedAt": "2026-11-02",
      "coverUrl": null,
      "sharedBy": "them",
      "sharedByUser": { "displayName": "Diego Martínez", "avatarUrl": null }
    }
  ],
  "nextCursor": null,
  "summary": { "all": 12, "me": 8, "them": 4 }
}
```

**Regla (decidida):**
- **Tuyos:** recuerdos de mi cuenta donde mencioné a esa persona.
- **De él:** los recuerdos de la cuenta de su usuario vinculado que él me compartió, es decir, a los que tengo acceso por un permiso (directo, heredado de una carpeta o por una etiqueta en la que estoy). No importa si me mencionó o no. Solo aplica si la persona está vinculada.

Depende del módulo de recuerdos (carpetas, recuerdos, permisos y menciones), que todavía no existe. Hasta entonces, la interfaz muestra el estado vacío.

**Estados de la interfaz:**
- Cargando: cabecera esqueleto y tarjetas esqueleto.
- Sin recuerdos con esa persona:
  - tarjeta punteada: "Todavía no hay recuerdos con…";
  - botón "Crear un recuerdo".
- Filtro sin resultados ("De Diego" en 0):
  - mensaje "Diego aún no te ha compartido recuerdos";
  - sin botón.
- Persona no encontrada (404): página "Esta persona ya no está en tu lista", con un enlace a Personas.
- Error de carga: mensaje y botón "Reintentar".

---

## 5. Agregar y editar persona

**Pantallas:**
- Diálogo Editar.
- Diálogo Agregar, con las pestañas Sin cuenta y Buscar en Dandays.

**Cómo funciona:**
- **Editar.** Cambias o quitas la foto. Si la persona está vinculada, "Usar la suya" pone `avatarPath: null` y se muestra la de su perfil.
  - Nombre completo (`fullName`, hasta 80 caracteres) y apodo (`nickname`, hasta 50): ambos opcionales por separado, pero al menos uno es obligatorio si no está vinculada (si lo está, ambos son opcionales y se aplica la precedencia `nickname ?? fullName ?? linkedUser.displayName`).
  - Parentesco y cumpleaños: opcionales.
  - Estado (`lifeStatus`): `unknown` («No indicado», por defecto), `alive` («Vive») o `deceased` («Falleció»).
  - Teléfono o WhatsApp (`phone`, hasta 30 caracteres: números, espacios, `+`, `-`, `()` y `.`) y correo (`email`, hasta 254, se guarda en minúsculas): opcionales; vacío se guarda como `null`. Son datos de contacto privados del dueño de la cuenta; no envían invitaciones.
  - Etiquetas: se escriben con autocompletado, y "Crear etiqueta «x»" crea una al vuelo.
  - "Quitar de mis personas" pide confirmación.
- **Agregar · Sin cuenta.** Mismo formulario, con al menos nombre o apodo obligatorio.
- **Agregar · Buscar en Dandays.** Buscas por nombre o @usuario.
  - Si el usuario ya está en tus personas, se marca así.
  - Si no, el botón "Agregar y vincular" crea la persona y envía la solicitud de vínculo (ver la sección 6).
- **Foto:**
  - se reduce en el navegador a 512 px antes de subirla;
  - se pide un ticket;
  - se sube directo a Storage;
  - y se guarda `avatarPath`.

| Endpoint | Estado | Uso |
|---|---|---|
| `POST /persons` | Existe | Crear: acepta `fullName` (máx. 80) y `nickname` (máx. 50), requiriendo al menos uno; acepta `avatarPath` opcional dentro de `persons/<accountId>/`. |
| `PATCH /persons/:personId` | Existe | Editar: acepta `fullName` y `nickname` (`null` o `''` los limpia; si no está vinculada requiere conservar al menos uno); acepta `avatarPath` (validando el prefijo `persons/<accountId>/`) y borra el archivo anterior. |
| `DELETE /persons/:personId` | Existe | Borra también su foto de Storage (best-effort). |
| `POST /persons/avatar-upload` | Existe | `{ contentType, sizeBytes }` responde `{ path, uploadUrl, token }`. |
| `POST /tags` | Existe | Crear etiqueta al vuelo. |
| `GET /users/search?q=&limit=` | Existe | Incluye `avatarUrl`, `personId`, `relationStatus` de 4 estados y `linkRequestId`. |

**Cambios en `GET /users/search`:**
- **Fotos, privacidad y `personId` (listo):** `avatarUrl` firmada en lote; `@usuario` por prefijo desde 2 letras (quitando `@` inicial) y nombre (`displayName`) desde 3 letras; `account: true` y `personId: string | null`.
- **Con `person_link_requests`:** sumar `relationStatus: 'none' | 'linked' | 'outgoing_pending' | 'incoming_pending'` y `linkRequestId: string | null`:
  - `'linked'`: muestra «Ya está en tus personas» (enlace al perfil).
  - `'outgoing_pending'`: muestra «Solicitud pendiente» con opción de ir al perfil o **cancelar solicitud** si te equivocaste.
  - `'incoming_pending'`: muestra «Te envió una solicitud» y abre directo el diálogo de **Aceptar** (elegir persona existente o crear nueva) o **Rechazar**, evitando solicitudes cruzadas.
  - `'none'`: muestra «Agregar y vincular».

**Estados de la interfaz:**
- Guardando: el botón muestra que está cargando y el formulario se bloquea.
- Errores de campo: aparecen debajo de cada campo.
- Error general: toast.
- Subiendo foto: barra de progreso.
- Si la foto falla: "No pudimos subir la foto", y se puede guardar sin foto.
- Búsqueda: menos de 2 letras, "Escribe al menos 2 letras"; sin resultados, "No encontramos a nadie con «x»".
- Borrar: diálogo de confirmación con botón en rojo.

---

## 6. Vincular con su usuario (`person_link_requests`)

**Pantalla:** diálogo «Vincular a Lupita» y estado pendiente con cancelación en el perfil.

**Cómo funciona:**
- Buscas su cuenta, la eliges y envías la solicitud (sin vencimiento).
- Para el flujo «Agregar y vincular» desde Buscar en Dandays, existe un **endpoint atómico** (`POST /persons/link-requests`) que en una sola transacción crea la persona (inicializando `nickname = targetUser.displayName` si no llega) y envía la solicitud, componiendo funciones reutilizables de la capa de servicios.
- En la base de datos (`person_link_requests`), índices únicos parciales `WHERE status = 'pending'` impiden más de una solicitud pendiente por `person_id`, por `(from_account_id, to_user_id)` o por par simétrico `(LEAST, GREATEST)`.
- **Si te equivocaste de persona o de usuario:** mientras la solicitud esté pendiente, el perfil (y la búsqueda) muestran «Solicitud enviada a @usuario» con el botón **«Cancelar solicitud»** (`DELETE /persons/:personId/link-request`), que cambia el estado a `canceled`, libera de inmediato el índice para volver a vincular y marca como leído el aviso del destinatario.
- **Si la otra persona ya te envió solicitud (cruce):** al buscarla ves «Te envió una solicitud» y abres el diálogo de **Aceptar** o **Rechazar** en vez de enviar otra.
- La persona recibe un aviso en `notifications`. Al aceptarlo, **elige** si vincula tu cuenta a una persona sin cuenta que ya tenía o si crea una persona nueva ya vinculada (o confirma si ya te tenía vinculado).
- **Rechazo:** rechazar **no avisa** a quien la envió; el perfil vuelve a «Sin cuenta» y se puede volver a enviar de inmediato sin cooldown. No hay límite diario global por cuenta; solo un tope anti-acoso de **máx. 3 envíos al mismo usuario en 24 h**.

| Endpoint | Estado | Uso |
|---|---|---|
| `POST /persons/link-requests` | Existe | Endpoint atómico para «Agregar y vincular»: body `{ userId, nickname?, relationship?, tagIds? }`. |
| `POST /persons/:personId/link-request` | Existe | Body `{ userId }`. Crea una solicitud en `person_link_requests` y el aviso para quien recibe. Responde `201` con `pendingLink`. |
| `DELETE /persons/:personId/link-request` | Existe | **Cancelar la solicitud pendiente** (p. ej. si te equivocaste). Responde `204`. |
| `GET /link-requests/:id` | Existe | Datos del diálogo de aceptar (ver `docs/contratos/AVISOS.md`). |
| `POST /link-requests/:id/accept` | Existe | Aceptar eligiendo persona existente, nueva o `already_linked`. |
| `POST /link-requests/:id/decline` | Existe | Rechazar en silencio. Responde `204`. |

**Errores de solicitud de vínculo:**

| Código | Cuándo |
|---|---|
| `PERSON_ALREADY_LINKED` | La persona ya está vinculada. |
| `USER_ALREADY_IN_PERSONS` | Otra persona de tu cuenta ya está vinculada a ese usuario. |
| `LINK_REQUEST_PENDING` | Ya hay una solicitud pendiente para esa persona o hacia ese usuario. |
| `INCOMING_LINK_REQUEST_EXISTS` | Ese usuario ya te envió una solicitud pendiente (`linkRequestId` en `details`). |
| `LINK_REQUEST_LIMIT_REACHED` | Superaste los 3 envíos al mismo usuario en 24 h. |
| `CANNOT_LINK_SELF` | Intentaste vincularte contigo. |
| `NOT_FOUND` | No existe la persona o el usuario. |

**Estados de la interfaz:**
- Buscando: indicador de carga.
- Sin resultados: mensaje.
- Enviando: el botón muestra que está cargando.
- Enviada: el diálogo se cierra, sale el toast «Le enviamos la solicitud a @usuario» y el perfil muestra el estado pendiente con el botón **«Cancelar solicitud»**.
- Cancelada: toast «Solicitud cancelada» y el perfil vuelve de inmediato a «Sin cuenta».
- Rechazada: el perfil vuelve a «Sin cuenta» sin aviso al remitente.

---

## 7. Invitar por correo (`email_invitations`)

**Pantalla:** diálogo «Invitar a Lupita».

**Cómo funciona:**
- Escribes su correo y se envía una invitación para que cree su cuenta. **No vincula ni guarda su correo en texto claro:** son dos pasos 100% independientes.
- Cuando ya tenga cuenta, la vinculas después buscándola por su `@usuario`.
- La vista previa muestra cómo le llegará el correo.

| Endpoint | Estado | Uso |
|---|---|---|
| `POST /email-invitations` | Existe | Body `{ email }`. Envía el correo por `EmailSender` (Resend) con `await` y responde `201`. |

**Reglas:**
- La respuesta y el mensaje en pantalla son siempre neutros tenga o no cuenta ese correo (chequeado con `users.email_hash` vía HMAC-SHA256). Si ya tiene cuenta, no se envía correo.
- Sin vencimiento y sin seguimiento automático al registrarse (protege la privacidad de quien crea cuenta).
- **Límites anti-spam (contando todos los intentos en 24 h):**
  - Máx. **20 correos por cuenta** en 24 h.
  - Máx. **1 correo desde la misma cuenta** y máx. **2 correos en total** al mismo destinatario (`to_email_hash`) en 24 h. Error: `EMAIL_INVITATION_LIMIT_REACHED`.

**Estados de la interfaz:**
- Correo inválido: error en el campo.
- Enviando: el botón muestra que está cargando.
- Enviada: toast neutro («Si aún no tiene cuenta, le enviamos la invitación a lupita@correo.com»).
- Límite alcanzado: toast con el mensaje del límite.

---

## 8. Próximos cumpleaños (pantalla Hoy)

**Estado:** implementado.

| Endpoint | Estado | Uso |
|---|---|---|
| `GET /persons/birthdays?date=YYYY-MM-DD&days=30&limit=5` | Nuevo | Bloque «Próximos cumpleaños». |

**Respuesta:** `{ items: [{ person, nextBirthday, daysUntil, turnsAge }] }`. `person` es la misma forma de `GET /persons/:personId`.

**Reglas:**
- `date` lo manda el cliente. `days` de 1 a 366 (30 por defecto) y `limit` de 1 a 20 (5 por defecto).
- Incluye a quien cumple hoy (`daysUntil: 0`). Ordena por el más próximo.
- Un 29 de febrero se celebra el 28 en años no bisiestos.
- Se omiten fechas de nacimiento en el futuro.

---

## Orden sugerido de implementación

1. ~~Migración `6_link_requests_and_notifications` (`person_link_requests`, `email_invitations`, `users.email_hash`, índices en `notifications`)~~ — **aplicada**.
2. Módulo de avisos (`notifications`), solicitudes de vínculo (`link-requests`: enviar, cancelar, aceptar eligiendo existente/nueva, rechazar), `pendingLink` en `GET /persons`, `relationStatus` de 4 estados en `GET /users/search`, e invitaciones por correo (`email-invitations`).
3. `GET /persons/graph` y la vista de red (al final, ya con vínculos reales, usando intersección).
4. `GET /persons/:personId/memories`, cuando exista el módulo de recuerdos.

## Decididas

- **Privacidad de la red:** implementada mediante `users.show_network` (`GET/PATCH /me/privacy` y `GET /persons/graph`); las conexiones mutuas solo aparecen en la red de terceros si ambos usuarios tienen activo «Mostrar tus vínculos en la red».

- Recuerdos «de él» en su perfil: todos los que te compartió, no solo donde te mencionó.
- Invitar por correo (`email_invitations`) y vincular (`person_link_requests`) son dos tablas y dos pasos 100% independientes, sin vencimiento y sin aviso automático al registrarse.
- Solicitudes de vínculo: sin límite diario global por cuenta, solo 1 pendiente a la vez, cancelable por el remitente, rechazo silencioso con reenvío inmediato sin cooldown (tope anti-acoso de 3/día por par) y cruce resuelto mostrando la solicitud entrante en búsqueda.
- Al aceptar una solicitud, quien acepta elige vincular una persona sin cuenta existente o crear una nueva.
- Invitaciones por correo: máx. 20/día por cuenta, máx. 1/día por cuenta al mismo correo y máx. 2/día en total al mismo correo; chequeo de cuenta existente con `users.email_hash` (HMAC-SHA256) y mensaje siempre neutro.
- Privacidad de `GET /users/search`: `@usuario` por prefijo desde 2 letras (quitando `@` inicial) y nombre (`displayName`) desde 3 letras.
- «Agregar y vincular» va en un endpoint atómico componiendo funciones reutilizables de la capa de servicios.
- La vista de red se construye por intersección (ambos vinculados entre sí) y se implementa después de Avisos y Vínculos.
