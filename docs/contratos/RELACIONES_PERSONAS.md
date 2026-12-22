# Contrato · Relaciones entre personas

Estado: **Diseñado, sin implementar.**

- Diseño: lienzo Design, sección "Dandays nuevo · Relaciones entre personas (perfil de persona)" (https://claude.ai/artifact/XnWLsiA3RgE2ngLdHZhCyh). Tableros: `Relaciones-Persona`, `Relaciones-Vistas`, `Relaciones-Agregar`, `Relaciones-Estados`, `M-Relaciones-Persona` y `M-Relaciones-Agregar`.
- Pantalla: `docs/pantallas/RELACIONES_PERSONAS.md`.
- Relacionados:
  - `docs/contratos/PERSONAS.md`: sección 4 (perfil de persona) y sección 3 (vista de red).
  - La skill `base-de-datos`.

## 1. Qué es y qué no es

- Es una **red privada y manual** entre personas de **mi propia lista** (`persons` de mi cuenta). Por ejemplo: «Armando es papá de Paty», «Toby es mascota de Paty».
- **No** es la Vista de red (`GET /persons/graph`), que muestra cuentas conectadas y vínculos entre usuarios. Las dos no se mezclan: una relación no crea un vínculo, ni un vínculo crea una relación.
- **No** reemplaza a `persons.relationship`. Ese campo es texto libre y dice qué es la persona **para mí** («Prima»). Las relaciones dicen qué son **entre ellas**.
- Es **100% privada:**
  - solo la ve la cuenta que la creó;
  - no se avisa a nadie, ni a las personas con cuenta en Dandays;
  - no se comparte con la familia, ni en enlaces públicos, ni en recuerdos;
  - el que una persona tenga cuenta («tiene Dandays») no cambia nada.

## 2. Reglas de negocio

- **Las dos personas son de mi cuenta y son distintas.** No se puede relacionar a alguien consigo mismo ni con una persona de otra cuenta.
- **Una relación por par de personas.** Si ya existe, la pantalla ofrece editarla (`PERSON_RELATION_EXISTS`). Ver Pendientes.
- **Se ve desde los dos perfiles.** Se guarda una sola fila. El servidor la devuelve invertida según el perfil que se mire: «Armando es papá de Paty» en el perfil de Paty se ve como «Paty es hija de Armando» en el de Armando.
- **Tipos** (`person_relation_kind`). La fila se lee: «`related_person` es `kind` de `person`».

| Grupo | `kind` | Inverso | Etiquetas (f / m / n) |
|---|---|---|---|
| Familia | `parent` | `child` | Mamá / Papá / Mamá o papá |
| Familia | `child` | `parent` | Hija / Hijo / Hijo/a |
| Familia | `sibling` | `sibling` | Hermana / Hermano / Hermano/a |
| Familia | `grandparent` | `grandchild` | Abuela / Abuelo / Abuelo/a |
| Familia | `grandchild` | `grandparent` | Nieta / Nieto / Nieto/a |
| Familia | `uncle_aunt` | `nephew_niece` | Tía / Tío / Tío/a |
| Familia | `nephew_niece` | `uncle_aunt` | Sobrina / Sobrino / Sobrino/a |
| Familia | `cousin` | `cousin` | Prima / Primo / Primo/a |
| Familia | `partner` | `partner` | Pareja |
| Familia | `spouse` | `spouse` | Esposa / Esposo / Esposo/a |
| Amistades | `friend` | `friend` | Amiga / Amigo / Amigo/a |
| Amistades | `coworker` | `coworker` | Compañera / Compañero / Compañero/a |
| Amistades | `acquaintance` | `acquaintance` | Conocida / Conocido / Conocido/a |
| Mascotas | `pet` | `pet_owner` | Mascota |
| Mascotas | `pet_owner` | `pet` | Dueña / Dueño / Dueño/a |

- **Forma de la etiqueta** (`f`, `m` o `n`). `persons` no tiene género, así que cada lado guarda la suya:
  - `related_form`: cómo se llama a `related_person` (elegir «Papá» guarda `kind: parent`, `related_form: m`);
  - `person_form`: cómo se llama a `person` en el perfil del otro. Es lo que se elige en la vista previa («Hijo | Hija | Hijo/a»). Por defecto `n`.
- **Las etiquetas viven en el frontend**, en un catálogo por `kind` + forma. La API solo guarda claves, para poder cambiar textos sin migrar.
- **Al borrar una persona** se borran sus relaciones en cascada. Las demás personas no cambian.
- **Quitar una relación** no toca a las personas ni sus recuerdos.

## 3. Base de datos

Migración: la siguiente libre (la `17` ya existe y la `18` está propuesta para Privacidad del recuerdo). Se genera offline con `prisma migrate diff`, sin BOM, y el SQL manual se agrega a mano. La aplica el usuario.

- Enum `person_relation_kind` con los 15 valores de la tabla.
- Enum `person_relation_form`: `f`, `m`, `n`.
- Tabla `person_relations`:

| Columna | Tipo | Notas |
|---|---|---|
| `id` | `uuid` PK | `gen_random_uuid()` |
| `account_id` | `uuid` NOT NULL | FK `accounts(id)` ON DELETE CASCADE |
| `person_id` | `uuid` NOT NULL | FK compuesta `(person_id, account_id)` → `persons(id, account_id)` ON DELETE CASCADE |
| `related_person_id` | `uuid` NOT NULL | FK compuesta `(related_person_id, account_id)` → `persons(id, account_id)` ON DELETE CASCADE |
| `kind` | `person_relation_kind` NOT NULL | Qué es `related_person` de `person` |
| `related_form` | `person_relation_form` NOT NULL DEFAULT `'n'` | |
| `person_form` | `person_relation_form` NOT NULL DEFAULT `'n'` | |
| `created_at`, `updated_at` | `timestamptz(6)` | `now()` |

- **SQL manual:**
  - `CHECK (person_id <> related_person_id)`;
  - índice único `person_relations_pair_key` sobre `(account_id, LEAST(person_id, related_person_id), GREATEST(person_id, related_person_id))`, que impide dos relaciones para el mismo par en cualquier orden;
  - índices `(account_id, person_id)` y `(account_id, related_person_id)`;
  - `ENABLE ROW LEVEL SECURITY` sin políticas, como el resto de tablas (el backend usa su propio rol).
- Las FK compuestas garantizan en la base que las dos personas son de la misma cuenta.

## 4. Endpoints

Todos requieren sesión y trabajan sobre la cuenta activa. Una persona de otra cuenta responde `404 NOT_FOUND`, igual que `GET /persons/:personId`.

| Endpoint | Estado | Uso |
|---|---|---|
| `GET /persons/:personId/relations` | Nuevo | Relaciones de esa persona, desde su punto de vista. |
| `POST /persons/:personId/relations` | Nuevo | Crea una relación. |
| `PATCH /persons/:personId/relations/:relationId` | Nuevo | Cambia `kind` y formas. No cambia a las personas. |
| `DELETE /persons/:personId/relations/:relationId` | Nuevo | La quita. `204`. |

**`GET /persons/:personId/relations`:**
```json
{
  "items": [
    {
      "relationId": "uuid",
      "other": { "personId": "uuid", "nickname": "Armando", "avatarUrl": null, "hasAccount": true },
      "kind": "parent",
      "form": "m",
      "inverseForm": "f"
    }
  ],
  "count": 7
}
```
- El servidor invierte la fila si `:personId` es `related_person_id`:
  - `kind` pasa a su inverso;
  - `form` y `inverseForm` se intercambian.
- Así, `kind` + `form` siempre describen a `other` visto desde `:personId` («Armando es papá»), e `inverseForm` cómo se ve `:personId` desde `other` («hija»).
- Orden: grupo (Familia, Amistades, Mascotas), después el orden de la tabla de tipos y luego el nombre.
- Sin paginación: se espera un número pequeño por persona.
- `avatarUrl` va firmada, como en `GET /persons/:personId`.

**`POST /persons/:personId/relations`:**
```json
{ "relatedPersonId": "uuid", "kind": "parent", "form": "m", "inverseForm": "f" }
```
- `form` e `inverseForm` son opcionales (`n` por defecto).
- Responde `201` con el item, en la misma forma que el `GET`.
- El servidor guarda `person_id = :personId` y `related_person_id = relatedPersonId`, sin normalizar el orden. El único por par evita duplicados.

**`PATCH`:** acepta `kind`, `form` e `inverseForm`, interpretados desde el punto de vista de `:personId`. Responde el item actualizado.

**Errores:**

| Código | HTTP | Cuándo |
|---|---|---|
| `VALIDATION_ERROR` | 400 | `relatedPersonId` igual a `:personId`, `kind` o forma desconocidos, o `relatedPersonId` que no es de la cuenta (no se revela si existe en otra). Campo `body.relatedPersonId` o `body.kind`. |
| `PERSON_RELATION_EXISTS` | 409 | **Nuevo en `error-catalog.ts`.** Ya hay una relación para ese par. Trae `details.relationId` para abrir la edición, como `INCOMING_LINK_REQUEST_EXISTS`. |
| `NOT_FOUND` | 404 | `:personId` o `:relationId` no existen en la cuenta, o la relación no incluye a `:personId`. |

**Sin avisos:** ningún endpoint crea `notifications` ni deja rastro visible para otras cuentas.

## 5. Permisos

- Solo la cuenta dueña de las dos personas. Hoy una cuenta es una persona usuaria.
- Si en el futuro hay cuentas compartidas (familia), las relaciones siguen siendo de la cuenta, no de cada miembro. Se decide cuando exista ese modelo.

## Pendientes (decide el usuario)

1. **¿Una relación por par?** Se recomienda **sí**. Lo diseñado no permite que Carlos sea «esposo» y «compañero» de Paty a la vez: es más simple de leer y evita redes confusas. Si se quiere permitir más de una, el único pasa a ser por par + `kind`.
2. **Catálogo y forma neutra.** Se recomiendan los 15 tipos de la tabla, con la inversa en forma neutra («Hijo/a») por defecto. Faltan, por ejemplo, suegros, cuñados, padrastros o padrinos. Se puede agregar un tipo «Otra» con texto libre (`custom_label`), que no tendría inversa automática.
3. **Pestaña en celular.** El diseño propone que el perfil en celular tenga pestañas «Recuerdos · Datos · Relaciones». Hoy el perfil en celular es una sola columna.
4. **Sugerencias automáticas** («Si Armando es papá de Paty y Lucía es hermana de Paty, ¿Armando es papá de Lucía?»). No están en v1. Se recomienda dejarlas para después.
