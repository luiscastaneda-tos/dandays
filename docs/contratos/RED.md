# Contrato · Vista de red de personas

Estado: **implementado** en `backend/src/modules/persons/`. Reemplaza y amplía la sección 3 de `docs/contratos/PERSONAS.md`.

- Diseño: lienzo Design, tablero `People-Graph` ("Personas · vista de red").
- Pantalla: `docs/pantallas/RED.md`.
- Relacionado: `docs/contratos/PRIVACIDAD.md` (ajuste `showNetwork`), `docs/contratos/PERSONAS.md` (personas, etiquetas y vínculos).

## 1. Endpoint

| Endpoint | Auth | Uso |
|---|---|---|
| `GET /persons/graph?tagId=` | `auth` + `account` | Tus personas y las conexiones entre ellas. |

Vive en el módulo `persons` (servicio, repositorio Prisma y ruta con `defineRoute`).

**Query:**

| Parámetro | Regla |
|---|---|
| `tagId` | Opcional. Solo personas con esa etiqueta de la cuenta activa. Si la etiqueta no es de la cuenta: `404 NOT_FOUND`. |

## 2. Respuesta

```json
{
  "me": { "displayName": "Ana Ruiz", "avatarUrl": null },
  "nodes": [
    {
      "personId": "uuid",
      "displayName": "Diego",
      "relationship": "Hermano",
      "avatarUrl": null,
      "linked": true,
      "username": "diegomtz"
    },
    {
      "personId": "uuid",
      "displayName": "Lupita",
      "relationship": "Abuela",
      "avatarUrl": null,
      "linked": false,
      "username": null
    }
  ],
  "edges": [
    { "fromPersonId": "uuid", "toPersonId": "uuid" }
  ],
  "truncated": false
}
```

| Campo | Regla |
|---|---|
| `me` | El usuario que mira (`displayName` y avatar de su perfil). |
| `nodes[].displayName` | El mismo nombre que en la cuadrícula: apodo de la persona si lo tiene; si no, el `displayName` del usuario vinculado. |
| `nodes[].relationship` | Parentesco de la persona, o `null`. |
| `nodes[].avatarUrl` | Foto de la persona; si no tiene, la del usuario vinculado; si no, `null`. URL firmada, como en `GET /persons`. |
| `nodes[].linked` | `true` si la persona tiene `linkedUserId`. |
| `nodes[].username` | Usuario de Dandays si está vinculada, para el panel ("Hermano · @diegomtz"). `null` si no. |
| `edges` | Conexiones entre dos de tus personas (sección 3). Sin duplicados: un solo `{from, to}` por par, con `fromPersonId < toPersonId`. |
| `truncated` | `true` si había más de 150 personas. |

**Nunca** trae `userId`, ni personas o usuarios fuera de tu lista. Las líneas de "Tú" a cada persona no van en `edges`: la pantalla las dibuja con `nodes`.

## 3. Regla de las conexiones

Sean A y B dos personas de tu cuenta, vinculadas a los usuarios uA y uB (uA ≠ uB).

Hay conexión A–B solo si se cumplen **todas**:
1. **uA tiene a uB:** alguna cuenta donde uA es miembro tiene una persona con `linkedUserId = uB`.
2. **uB tiene a uA:** lo mismo al revés (intersección).
3. **Los dos muestran su red:** `uA.show_network = true` y `uB.show_network = true` (ver `docs/contratos/PRIVACIDAD.md`).

Consecuencias:
- Personas sin cuenta (`linked: false`) nunca tienen conexiones con otras; solo su línea punteada contigo.
- Si uno de los dos borra al otro de su lista, la conexión desaparece.
- Si dos de tus personas apuntan al mismo usuario, no se conectan entre sí.
- Tu propio `show_network` no afecta tu vista: siempre ves tus líneas y las conexiones entre tu gente que sí aceptan mostrarse. Solo afecta lo que otros ven de ti.

**Consulta sugerida** (una sola, sin N+1):

```sql
WITH mine AS (
  SELECT p.id AS person_id, p.linked_user_id AS user_id
  FROM persons p
  JOIN users u ON u.id = p.linked_user_id AND u.show_network
  WHERE p.account_id = $account AND p.id = ANY($personIds)
),
has AS (
  SELECT DISTINCT am.user_id AS owner_id, p.linked_user_id AS target_id
  FROM account_members am
  JOIN persons p ON p.account_id = am.account_id
  WHERE am.user_id IN (SELECT user_id FROM mine)
    AND p.linked_user_id IN (SELECT user_id FROM mine)
)
SELECT a.person_id AS from_id, b.person_id AS to_id
FROM mine a
JOIN mine b ON a.person_id < b.person_id AND a.user_id <> b.user_id
JOIN has ab ON ab.owner_id = a.user_id AND ab.target_id = b.user_id
JOIN has ba ON ba.owner_id = b.user_id AND ba.target_id = a.user_id;
```

`$personIds` son los nodos ya filtrados por etiqueta y límite. Se puede escribir con `$queryRaw` en el repositorio Prisma. Los índices `persons(linked_user_id)` y `account_members(user_id)` ya existen.

## 4. Límites y orden

- Hasta **150** nodos. Si la cuenta (o la etiqueta) tiene más, se toman primero las vinculadas y luego por nombre, y se marca `truncated: true`.
- `nodes` va ordenado por nombre visible, para que la posición en el círculo sea estable entre visitas.
- El filtro `tagId` se aplica antes del límite.

## 5. Errores

| Código | Cuándo |
|---|---|
| `401 UNAUTHORIZED` | Sin sesión. |
| `404 NOT_FOUND` | `tagId` no existe en la cuenta activa. |
| `400 VALIDATION_ERROR` | `tagId` no es UUID. |

## 6. Pruebas sugeridas

- Conexión solo con intersección: si uno de los dos no tiene al otro, no hay línea.
- `show_network = false` en uno de los dos quita la línea; el `show_network` del que mira no cambia su vista.
- Personas sin cuenta sin conexiones; dos personas con el mismo usuario no se conectan.
- Nunca aparecen usuarios fuera de la lista ni `userId` en la respuesta.
- `tagId` filtra nodos y conexiones; `tagId` ajeno → 404.
- Más de 150 personas → `truncated: true` y prioridad a vinculadas.
- Aristas sin duplicados y con `fromPersonId < toPersonId`.
- Regenerar `openapi.json` y `schema.d.ts`.
