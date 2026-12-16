# Contrato · Buscar recuerdos y ramas

Estado: **implementado** (`backend/src/modules/search/` + `frontend/src/features/memories/`).

- Diseño: lienzo Design, sección "Dandays nuevo · Buscar recuerdos y ramas" (tableros `Buscar`, `M-Buscar`, `Buscar-Estados`).
- Pantalla: `docs/pantallas/BUSCAR.md`.
- Relacionado: `docs/contratos/RECUERDOS.md` (tarjetas, permisos y compartidos).

## 1. Endpoint

| Endpoint | Auth | Uso |
|---|---|---|
| `GET /search?q=&scope=all\|mine\|shared&limit=&cursor=` | `auth` + `account` | Busca ramas y recuerdos que el usuario puede abrir. |

Se propone un solo endpoint en lugar de agregar `q` a `GET /memories`, `GET /folders` y `GET /shared`:
- La pantalla pide ramas y recuerdos juntos, con un solo estado de carga.
- Los tres listados de hoy tienen formas y reglas de acceso distintas (propios por cuenta; compartidos por dueño). Unirlos en el cliente duplicaría la lógica de permisos.
- Vive en un módulo nuevo `search` que reutiliza los repositorios y el `AccessResolver` existentes.

**Query:**

| Parámetro | Regla |
|---|---|
| `q` | Obligatorio. Se recorta; de 2 a 80 caracteres. Si no cumple: `400 VALIDATION_ERROR`. |
| `scope` | `all` (por defecto), `mine` o `shared`. |
| `limit` | Recuerdos por página: por defecto 20, máximo 50. |
| `cursor` | Id del último recuerdo de la página anterior. Si llega `cursor`, solo se devuelven recuerdos (`folders.items` vacío). |

## 2. Qué coincide

La comparación **no distingue mayúsculas ni acentos** y busca el texto en cualquier parte ("abue" encuentra "Casa de la Abuela").

| Tipo | Campos |
|---|---|
| Rama | `folders.name` |
| Recuerdo | `title`, `description`, `place` y nombres de las personas mencionadas |

**Personas mencionadas:** para proteger la privacidad del dueño (en `docs/DOMINIO.md` las menciones son privadas y no se muestran en recuerdos compartidos), las menciones se buscan **únicamente en recuerdos propios (`isMine: true`)** usando el apodo de la persona o el nombre del usuario vinculado. En recuerdos compartidos (`isMine: false`) se busca solo en `title`, `description` y `place`.

**Implementación actual (portable entre Supabase y AWS Postgres):**
- Se cargan los candidatos accesibles por lote `O(1)` (reutilizando `prisma-access-summary.ts`) y se aplica normalización Unicode NFD (`normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()`) en `search-matcher.ts`, la misma que usa el cálculo de `match.text` y el resaltado `<mark>` en frontend.
- Sin migración ni dependencia de la extensión `extensions.unaccent` de Supabase para facilitar la migración futura a AWS Postgres. Si el volumen por cuenta crece a miles de recuerdos, se agregará `unaccent` + `pg_trgm` + índices GIN en una sola migración de rendimiento (ver `docs/PENDIENTES_POR_APROBAR.md`).

## 3. Alcance y permisos

- `mine`: ramas y recuerdos de la cuenta activa (`accountId`).
- `shared`: lo que otros le compartieron, con las mismas reglas que `GET /shared`: grants por persona o etiqueta, herencia de ramas y personas vinculadas en otras cuentas (`findAccessibleMemoriesInAccount`).
- `all`: la unión de los dos.
- Una rama compartida aparece si el usuario puede abrirla (`resolveFolder` ≠ `null`), aunque el acceso venga heredado de su rama padre.
- Nunca se devuelve un elemento al que el usuario no pueda entrar. Si lo borran o le quitan el acceso entre la búsqueda y el clic, la pantalla de destino responde `404` (ver `docs/pantallas/NO_ENCONTRADO.md`).

## 4. Respuesta

```json
{
  "query": "abuela",
  "scope": "all",
  "folders": {
    "items": [
      {
        "id": "uuid",
        "name": "Casa de la abuela",
        "parent": { "id": "uuid", "name": "Familia" },
        "memoryCount": 3,
        "folderCount": 1,
        "cover": { "mediaId": "uuid", "url": "https://…", "isAuto": true },
        "isMine": true,
        "owner": null,
        "access": { "mode": "private", "inheritsAccess": false, "peopleCount": 0, "preview": [] }
      },
      {
        "id": "uuid",
        "name": "Recetas de la abuela",
        "parent": null,
        "memoryCount": 5,
        "folderCount": 0,
        "cover": null,
        "isMine": false,
        "owner": {
          "userId": "uuid",
          "displayName": "Diego Martínez",
          "username": "diego",
          "avatarUrl": null,
          "myLabel": "Diego"
        },
        "access": null
      }
    ],
    "hasMore": false
  },
  "memories": {
    "items": [
      {
        "card": { "…": "mismo memoryCardSchema de GET /memories" },
        "isMine": true,
        "owner": null,
        "match": { "field": "place", "text": "Casa de la abuela, Toluca" }
      }
    ],
    "nextCursor": null
  },
  "otherScopeHasResults": false
}
```

**Ramas** (`folders`):
- Solo en la primera página. Máximo 6, ordenadas por nombre.
- `hasMore: true` si hay más; la pantalla sugiere afinar la búsqueda.
- `parent`: rama padre inmediata, o `null` si es de primer nivel. En las compartidas, `parent` va en `null` si el usuario no puede ver la rama padre.
- `owner` va en `null` para las propias; en las compartidas usa la misma forma que en `GET /shared`.
- `access` (privacidad) solo para las propias.

**Recuerdos** (`memories`):
- `card` reutiliza `memoryCardSchema`, con `access: null` en los compartidos, igual que hoy.
- `match`: dónde coincidió, cuando **no** fue en el título.
  - `field`: `description`, `place` o `person`.
  - `text`: para `description`, un fragmento de hasta 120 caracteres alrededor de la coincidencia, con `…` al inicio o final si se recortó; para `place`, el lugar completo; para `person`, el nombre de la persona como la ve el usuario.
  - Si coincide en el título, `match: null` (el título ya se resalta).
  - Si coincide en varios campos, gana el primero de este orden: `title`, `place`, `person`, `description`.
- Orden: `happenedAt` descendente (sin fecha al final), luego `createdAt` y `id` descendentes. Cursor estable por `id`.
- `otherScopeHasResults`: booleano que solo se evalúa cuando `scope !== 'all'`, `cursor` no se envió y la búsqueda actual devolvió 0 ramas y 0 recuerdos; ahorra una segunda llamada desde el cliente para mostrar «Ver en Todo».

**Errores:**

| Código | Cuándo |
|---|---|
| `VALIDATION_ERROR` | `q` con menos de 2 o más de 80 caracteres, `scope` inválido o `cursor` que no es UUID. |

## 5. Estado de implementación

1. Módulo `search` implementado sin migración adicional (normalización Unicode NFD portable, sin acoplar a `extensions.unaccent` de Supabase; `unaccent`/`pg_trgm` GIN queda en `docs/PENDIENTES_POR_APROBAR.md` para escala futura).
2. Repositorio modularizado (`prisma-search.repository.ts`, `prisma-search-candidates.ts`, `prisma-search-hydrate.ts`) reutilizando `findFolderAutoCovers` (`infra/prisma-folder-covers.ts`) y `prisma-access-summary.ts`.
3. Tests del servicio y matcher (`search.service.test.ts`, `search-matcher.test.ts`) + `openapi.json` y `schema.d.ts` actualizados.
4. Frontend completo (ver `docs/pantallas/BUSCAR.md`).
