# Contrato · Privacidad

Estado: **implementado** (migración offline `10_privacy`).

- Diseño: lienzo Design, tableros `Privacidad`, `M-Privacidad` y `Privacidad-Estados`.
- Pantalla: `docs/pantallas/PRIVACIDAD.md`.
- Relacionado: búsqueda de usuarios (`GET /users/search`) y solicitudes de vínculo (`/persons/link-requests`).

Cuenta y seguridad (`/cuenta/seguridad`) **no tiene contrato**: usa solo Supabase Auth. Ver `docs/pantallas/SEGURIDAD.md`.

## 1. Datos

Tres columnas nuevas en `users`. Migración offline `10_privacy` (la aplica el equipo; los agentes no corren `migrate`):

```sql
CREATE TYPE "user_discoverability" AS ENUM ('name_or_username', 'username_only');

ALTER TABLE "users"
  ADD COLUMN "discoverable_by" "user_discoverability" NOT NULL DEFAULT 'name_or_username',
  ADD COLUMN "accepts_link_requests" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "show_network" BOOLEAN NOT NULL DEFAULT true;
```

En Prisma: `discoverableBy UserDiscoverability @default(name_or_username) @map("discoverable_by")`, `acceptsLinkRequests Boolean @default(true) @map("accepts_link_requests")`, `showNetwork Boolean @default(true) @map("show_network")`.

Los valores por defecto mantienen el comportamiento de hoy: nadie cambia de privacidad al aplicar la migración.

## 2. Endpoints

| Endpoint | Auth | Uso |
|---|---|---|
| `GET /me/privacy` | `auth` | Lee la configuración. |
| `PATCH /me/privacy` | `auth` | Cambia uno o varios campos. |

Viven en el módulo `me` (junto a `GET/PATCH /me`). No dependen de la cuenta activa: son del usuario.

**Respuesta de los dos:**

```json
{
  "findableBy": "username_only",
  "linkRequests": "anyone",
  "showNetwork": true,
  "pendingIncomingRequests": 2
}
```

| Campo | Tipo | Columna |
|---|---|---|
| `findableBy` | `name_or_username` \| `username_only` | `discoverable_by` |
| `linkRequests` | `anyone` \| `nobody` | `accepts_link_requests` (`true` = `anyone`) |
| `showNetwork` | boolean | `show_network` |
| `pendingIncomingRequests` | entero, solo lectura | conteo de solicitudes recibidas en estado `pending` |

`pendingIncomingRequests` sirve para el texto de confirmación "Las 2 que tienes pendientes…".

**Body de `PATCH`:** objeto parcial con `findableBy`, `linkRequests` y/o `showNetwork`. Debe traer al menos un campo; si viene vacío o con un valor inválido: `400 VALIDATION_ERROR`. Es idempotente y regresa el objeto completo.

## 3. Efectos

### Búsqueda de usuarios · `GET /users/search`

- `name_or_username` (hoy): coincide por prefijo de `username` desde 2 caracteres y por `displayName` desde 3.
- `username_only`: el usuario **solo** aparece si `q` (sin `@` inicial, recortado y sin distinguir mayúsculas) es **igual** a su `username`. No coincide por prefijo ni por nombre.
- Se aplica en el `where` del repositorio, no filtrando después, para que `limit` siga siendo correcto.
- Excepción: si ya existe un vínculo (`relationStatus: 'linked'`) o una solicitud pendiente entre los dos, el usuario sí aparece por nombre. Así no se "pierde" de una búsqueda a alguien que ya te conoce.
- Nuevo campo en cada resultado: `acceptsRequests: boolean` (copia de `accepts_link_requests`). La pantalla muestra "No recibe solicitudes" cuando es `false` y `relationStatus` es `none`.

### Solicitudes de vínculo

- `POST /persons/link-requests` y `POST /persons/:personId/link-request` rechazan si el destinatario tiene `accepts_link_requests = false`:

```ts
LINK_REQUESTS_PAUSED: defineError({
  status: 403,
  message: () => 'This user is not accepting link requests right now.',
})
```

- La validación va **después** de `CANNOT_LINK_SELF`, `USER_ALREADY_IN_PERSONS`, `INCOMING_LINK_REQUEST_EXISTS` y `LINK_REQUEST_PENDING` (antes del tope diario). Así, si alguien pausó solicitudes pero ya te envió una a ti, el buscador y el endpoint siguen dejándote revisar y aceptar su solicitud entrante en vez de responder `403`.
- Las solicitudes **recibidas** que ya estaban pendientes no cambian: se pueden aceptar o rechazar.
- El usuario con solicitudes pausadas **sí** puede mandar solicitudes. Si manda una y el otro la acepta, el vínculo se crea normal.
- Las invitaciones por correo no cambian.

### Red · `showNetwork`

- Lo usa `GET /persons/graph` (`docs/contratos/RED.md`): una línea entre dos usuarios vinculados mutuamente solo se muestra a un tercero si **los dos** tienen `show_network = true`.
- Tu propia vista de red no cambia: siempre ves tus vínculos.
- Con esto queda cerrado el ajuste de privacidad de la red.

### Bloqueos

Fuera de este contrato. Cuando se haga, tabla `user_blocks (blocker_id, blocked_id, created_at)` y sus efectos en búsqueda y solicitudes.

## 4. Errores

| Código | Cuándo |
|---|---|
| `400 VALIDATION_ERROR` | Body vacío o con valores inválidos. |
| `401 UNAUTHORIZED` | Sin sesión. |
| `403 LINK_REQUESTS_PAUSED` | Al mandar una solicitud a quien tiene las solicitudes pausadas. |

## 5. Pruebas sugeridas

- Servicio `me`: lee valores por defecto; PATCH parcial; PATCH vacío → 400; `pendingIncomingRequests` cuenta solo pendientes recibidas.
- Búsqueda: `username_only` no aparece por nombre ni por prefijo; sí por usuario exacto (con y sin `@`, mayúsculas distintas); sí aparece por nombre si ya hay vínculo o solicitud pendiente; `acceptsRequests` en la respuesta.
- Solicitudes: `LINK_REQUESTS_PAUSED` en los dos endpoints; pendientes previas se pueden aceptar; quien pausó puede mandar.
- Regenerar `openapi.json` y `schema.d.ts`.
