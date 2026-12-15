# Contrato · Mi perfil

Estado: **implementado y verificado** (`GET /me` con `createdAt`, `PATCH /me` con borrado de foto anterior y `GET /usernames/:username/availability` con hasta 3 `suggestions`, publicados en `backend/openapi.json`).

- Diseños: lienzo Design, sección «Dandays nuevo · Mi cuenta», tableros `Mi-Perfil`, `M-Mi-Perfil` y `Mi-Perfil-Estados`.
- Pantalla para el frontend: `docs/pantallas/PERFIL.md`.
- No necesita migración: `users` ya tiene `username`, `display_name`, `avatar_path` y `created_at`.

Reglas generales:
- Todo vive bajo `/api/v1` con `auth: true`. No lleva `account: true`: el perfil es del usuario, no de la cuenta.
- Los errores van al catálogo (`ERROR_CATALOG`). Solo se reutilizan códigos que ya existen.

---

## 1. Qué hay que hacer

1. `GET /me`: agregar `createdAt`.
2. `PATCH /me`: editar nombre, usuario y foto, o quitar la foto.
3. `GET /usernames/:username/availability`: agregar `suggestions` cuando el usuario está ocupado.

---

## 2. `GET /me` (cambio)

Agregar un campo a `meSchema`:

```json
{
  "id": "uuid",
  "username": "ana.ruiz",
  "displayName": "Ana Ruiz",
  "avatarUrl": "https://…",
  "createdAt": "2025-03-04T18:20:00Z",
  "account": { "…": "igual que hoy" }
}
```

- `createdAt` sale de `users.created_at`. La pantalla lo muestra como «En Dandays desde marzo de 2025».
- `POST /me` y `PATCH /me` responden el mismo `meSchema`, así que también lo traen.

El correo **no** se agrega a `/me`: el frontend ya lo tiene en la sesión de Supabase y lo enmascara él mismo (ver la pantalla).

---

## 3. `PATCH /me`

Edita el perfil del usuario autenticado.

**Cuerpo:** todos los campos son opcionales, pero debe venir al menos uno.

```json
{
  "displayName": "Ana Ruiz Morales",
  "username": "ana.ruiz.m",
  "avatarPath": "users/<userId>/<uuid>.jpg"
}
```

| Campo | Regla |
|---|---|
| `displayName` | Igual que en el registro: `trim`, de 1 a 50 caracteres. Reutilizar `displayNameSchema`. |
| `username` | Igual que en el registro: `usernameSchema` (`trim`, minúsculas, de 3 a 30 caracteres, letras, números, `.` y `_`, sin punto al inicio ni al final ni dos seguidos). |
| `avatarPath` | `string` para poner una foto nueva, que se sube antes con `POST /me/avatar-upload`. `null` para quitar la foto. Si viene un `string`, debe estar dentro de `userAvatarPrefix(userId)` (la misma validación que `POST /me`). |

Un cuerpo vacío (`{}`) responde `VALIDATION_ERROR` con el mensaje «Send at least one field to update.».

**Respuesta:** `200` con `meSchema`, ya con los datos nuevos y la URL firmada de la foto nueva.

**Comportamiento:**
- Si `username` es igual al actual, no se trata como cambio. No responde `USERNAME_TAKEN` contra sí mismo.
- Si el usuario ya existe, responde `USERNAME_TAKEN` (`409`, con `{ username }`), igual que en el registro.
  - Hay que revisarlo antes y además atrapar la violación de unicidad (`P2002`) al guardar, por si dos personas piden el mismo usuario a la vez. Se reutiliza `isUniqueViolation` del repositorio.
- Si no completó el registro, responde `ONBOARDING_REQUIRED`.
- Al cambiar o quitar la foto, la foto anterior se borra del bucket `avatars` **después** de guardar en la base.
  - Es un borrado de buen esfuerzo: si falla, se registra en el log y la respuesta sigue siendo `200`.
  - No se borra si el `avatarPath` nuevo es igual al anterior.
- `accounts.name` **no** cambia. Hoy no se muestra en ningún lado; ver Pendientes.
- No hay espera entre cambios de usuario: se puede cambiar cuando se quiera. El frontend siempre pide confirmar antes.

**Errores:** `VALIDATION_ERROR`, `USERNAME_TAKEN`, `ONBOARDING_REQUIRED`.

**Qué pasa en el resto de la app al cambiar** (no requiere código extra, solo verificarlo):
- Avisos, búsqueda de usuarios, personas vinculadas y solicitudes leen `users` en vivo por `user_id`, así que muestran el nombre, el usuario y la foto nuevos.
- Quien te guardó con un apodo o con una foto propia sigue viendo los suyos (`persons.nickname` y `persons.avatar_path`).
- El usuario anterior queda libre de inmediato para cualquiera.

**Capas:**
- `me.schemas.ts`: `updateMeBodySchema`, con `.refine` para exigir al menos un campo.
- `me.service.ts`: `updateProfile(userId, input)`, que valida el prefijo de la foto, compara con el perfil actual, guarda y luego borra la foto anterior.
- `me.repository.ts`: `updateProfile(userId, changes)`, que devuelve `{ status: 'updated', profile, previousAvatarPath }`, `{ status: 'username_taken' }` o `{ status: 'not_found' }`.

---

## 4. `GET /usernames/:username/availability` (cambio)

Agregar sugerencias cuando el usuario está ocupado:

```json
{ "available": false, "suggestions": ["ana.ruiz.m", "anaruiz_", "ana.ruiz95"] }
```

- `suggestions` siempre viene: es `[]` cuando `available` es `true`.
- Cuando está ocupado, devuelve hasta 3 sugerencias **libres** que cumplen `usernameSchema`.
- Se generan a partir del usuario pedido con:
  - el sufijo `_`;
  - un punto y la primera letra de una palabra (`.m`);
  - dos dígitos (`95`, `07`…).
- Se revisan todas en **una sola consulta** (`WHERE username IN (…)`) y se recortan a 30 caracteres.
- Las sugerencias no reservan nada: al guardar se vuelve a validar.
- Sirve también para el registro, que ya usa este mismo endpoint.

---

## Orden sugerido

1. `createdAt` en `GET /me`, y regenerar `openapi.json`.
2. `PATCH /me` con sus pruebas del servicio:
   - cambiar solo el nombre;
   - poner el mismo usuario;
   - usuario ocupado, revisado antes;
   - usuario ocupado por carrera (`P2002`);
   - foto con un prefijo ajeno;
   - quitar la foto (borra la anterior);
   - cuerpo vacío.
3. `suggestions` en la disponibilidad.
4. `npm run api:types` en el frontend.

## Decididas

- El perfil público es foto, nombre y usuario. El correo nunca se muestra a otros.
- Se puede cambiar el usuario sin tiempo de espera, siempre con confirmación en el frontend.
- La foto se guarda en cuanto termina de subir, con su propio `PATCH /me` (`{ avatarPath }`). Nombre y usuario se guardan con «Guardar cambios».
- No hay recortador de foto en esta versión.
- Cuenta y seguridad, Privacidad, Membresía y pagos, Ayuda y Dejar un comentario existen como rutas con una pantalla «Estamos construyendo esta sección» hasta que tengan diseño y contrato.

## Pendientes

- Mantener `accounts.name` igual al nombre de la persona en la cuenta personal, si algún día se muestra.
- Pantallas de Cuenta y seguridad (cambiar correo y contraseña, métodos de entrada, borrar cuenta), Privacidad (quién puede encontrarte y mandarte solicitudes, mostrar conexiones en la red) y Membresía y pagos.
