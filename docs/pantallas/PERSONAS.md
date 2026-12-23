# Pantallas · Personas, red y vínculos

Guía de pantallas para `features/persons/` y `features/navigation/`. Antes de tocar código, lee:
- `docs/FRONTEND.md`: reglas, reducers en `*.reducer.ts` y catálogo de componentes.
- `docs/contratos/PERSONAS.md` y `docs/contratos/AVISOS.md`: endpoints, respuestas y errores.

Estado: **parcialmente implementado**.
- **Implementado:** navegación (`AppShell` + `AppNavigationShell` en escritorio y barra inferior móvil), cuadrícula `/personas` (búsqueda con debounce 300 ms, filtros en URL, conteos, chips de etiquetas, paginación y los 4 estados), administración de etiquetas (`ManageTagsModal` + `useManageTags`), diálogos Agregar (Sin cuenta + Buscar en Dandays) y Editar (con foto comprimida a 512 px, «Usar la suya» / «Quitar foto», etiquetas al vuelo y confirmación destructiva) y perfil `/personas/[personId]` (cabecera con foto rápida, bloque «Datos de…» y estado vacío de recuerdos).
- **Pendiente:** barra superior móvil con campana, solicitudes de vínculo (`pendingLink`, `relationStatus` de 4 estados, diálogos Vincular/Aceptar/Cancelar), diálogo Invitar por correo (`POST /email-invitations`), recuerdos reales (`GET /persons/:personId/memories`) y vista de red (`GET /persons/graph`, al final).

## Rutas y ubicación

| Ruta | Pantalla | Archivo |
|---|---|---|
| `/personas` | Cuadrícula de personas | `app/(app)/personas/page.tsx` |
| `/personas?vista=red` | Vista de red (pendiente) | La misma página; la vista se lee de `searchParams`. |
| `/personas/[personId]` | Perfil de persona | `app/(app)/personas/[personId]/page.tsx` |

Toda la lógica de Personas y Etiquetas vive en `features/persons/` (`actions.ts`, `tag-actions.ts`, `queries.ts`, `schemas.ts`, `hooks/*.ts` + `hooks/*.reducer.ts` y `components/`). Las primitivas neutrales compartidas viven en `components/` (`Avatar`, `AvatarPicker`, `Button`, `Modal`, `ConfirmDialog`, `AppShell`).

## Navegación y menú de cuenta

- **Escritorio (implementado):** barra izquierda de 240 px (`w-60`) con `BrandLogo`, campana de avisos (badge numérico `1..9+` al conectar Avisos), enlaces Hoy / Personas / Recuerdos (próximamente) y disparador del menú de cuenta abajo.
- **Celular:** barra inferior fija implementada (Hoy, Personas, Recuerdos, Tú → hoja móvil con `Modal`). Pendiente agregar la barra superior móvil con la campana que lleva directo a `/avisos`.
- **Menú de cuenta (implementado):** lee directo de `useProfile()` (avatar, nombre, `@usuario`, plan, barra de espacio con `formatStorageBytes`, opciones futuras «Próximamente» y `SignOutMenuItem` en rojo).

## 1. Cuadrícula de personas (`/personas`) — implementado

- **Filtros en la URL:** `?q=`, `?tag=<tagId>` y `?cuenta=con-cuenta|sin-cuenta` (leídos por `readPersonsFilters` en `features/persons/schemas.ts`).
- **Componentes actuales:** `PersonsView`, `PersonsFiltersBar`, `PersonCard` (muestra hasta 3 etiquetas + `+N`), `PersonsGridStates` (`PersonsLoadingSkeleton` en `<Suspense>`, vacío, sin resultados y error), `ManageTagsModal` (`useManageTags` + `manageTags.reducer.ts`) y `PersonFormModal` (`usePersonForm` + `personForm.reducer.ts`, en variantes `short` y `full`).
- **`Agregar persona` / `Editar persona` (`PersonFormModal`):** tanto la variante `short` (modal rápido desde Recuerdos) como la `full` muestran los campos `Nombre` (`fullName`, máx. 80) y `Apodo` (`nickname`, máx. 50); mientras no esté vinculada se exige al menos uno de los dos.
- **Pendiente en cuadrícula:** mostrar el badge «Solicitud enviada» en `PersonCard` cuando exista `pendingLink`.

## 2. Perfil de persona (`/personas/[personId]`) — implementado base

> **Relaciones (implementado):** pestaña «Red de ‹persona›» en la columna principal de escritorio, tarjeta «Relaciones de ‹persona›» en Lista (top 5 + «Ver más») en la columna derecha, y pestaña «Relaciones» en celular. Ver `docs/pantallas/RELACIONES_PERSONAS.md`.

- **Componentes actuales:** `PersonProfileView`, `PersonDetailsCard` (columna derecha de 320 px; en «Datos de …» muestra `Nombre`, `Apodo`, parentesco, cumpleaños, estado, teléfono, correo, etiquetas y fecha de alta), `PersonMemoriesSection` (estado vacío) y `PersonNotFoundState` (404).
- **Pendiente en perfil:**
  - Bloque de vinculación pendiente: «Solicitud enviada a @usuario» con botón **«Cancelar solicitud»** (`DELETE /persons/:personId/link-request`).
  - Conectar los botones «Vincular con su usuario» e «Invitar por correo» (hoy marcados «Próximamente»).
  - Conectar `GET /persons/:personId/memories` con filtros `?de=todos|tuyos|suyos` cuando exista el módulo de Recuerdos.

## 3. Buscar en Dandays, Vincular y Cancelar (pendiente de `link-requests`)

### En pestaña «Buscar en Dandays» (dentro de `PersonFormModal`)
- Campo de búsqueda con espera de 300 ms (`@usuario` por prefijo desde 2 letras, nombre desde 3 letras).
- Cada resultado reacciona a `relationStatus`:
  - `linked`: badge verde «Ya está en tus personas» (enlace a `/personas/[personId]`).
  - `outgoing_pending`: «Solicitud pendiente» con opción de ver perfil o **cancelar solicitud** (`DELETE /persons/:personId/link-request`).
  - `incoming_pending`: «Te envió una solicitud» → abre directo el diálogo **«Aceptar solicitud»** (elegir persona existente o crear nueva, o rechazar) sin crear solicitud cruzada.
  - `none`: botón **«Agregar y vincular»**, que llama al endpoint atómico `POST /persons/link-requests` (crea la persona y envía la solicitud en una sola transacción), muestra toast «Le enviamos la solicitud a @usuario» y lleva al perfil.

### Diálogo «Vincular a `<nombre>`» (desde perfil sin cuenta)
- Título «Vincular a `<nombre>`», busca usuarios y envía `POST /persons/:personId/link-request`.
- Deshabilita resultados con `linked` u `outgoing_pending`; si tiene `incoming_pending`, ofrece abrir directo «Aceptar solicitud».
- **Errores en el diálogo:** `PERSON_ALREADY_LINKED`, `USER_ALREADY_IN_PERSONS`, `LINK_REQUEST_PENDING`, `INCOMING_LINK_REQUEST_EXISTS` y `LINK_REQUEST_LIMIT_REACHED` (3/día al mismo usuario).
- **Cancelar solicitud (si te equivocaste):** confirmación breve (`ConfirmDialog`) + `DELETE /persons/:personId/link-request`; toast «Solicitud cancelada» y el perfil vuelve de inmediato a «Sin cuenta».

## 4. Diálogo «Invitar por correo» (pendiente de `email-invitations`)

- Se abre desde «Invitar por correo» en el perfil de una persona sin cuenta.
- Campo «Su correo» validado con Zod + vista previa del correo + botones «Cancelar» y «Enviar invitación».
- Llama a **`POST /email-invitations`** (`201`).
- **Respuesta neutra:** toast siempre idéntico («Si aún no tiene cuenta, le enviamos la invitación a `<correo>`») para no revelar cuentas existentes. No vincula ni genera aviso al registrarse.
- **Límites anti-spam:** máx. 20 correos/día por cuenta, máx. 1/día por cuenta al mismo correo y máx. 2/día en total al mismo correo (`EMAIL_INVITATION_LIMIT_REACHED`).

## 5. Vista de red (`/personas?vista=red`) — al final, después de Avisos y Vínculos

Guía completa en `docs/pantallas/RED.md`.

- Espera a `GET /persons/graph` (conexiones calculadas por **intersección**: ambos usuarios se tienen vinculados).
- SVG propio sin librería de grafos, avatares HTML encima del SVG, selección en URL (`?vista=red&persona=<id>`), `InlineAlert` si `truncated: true` (>150 personas) y panel derecho con las conexiones dentro de tu lista.

## Checklist

- [x] Navegación escritorio + barra inferior móvil + menú de cuenta.
- [x] Cuadrícula `/personas`, filtros en URL, búsqueda, etiquetas y modales Agregar/Editar.
- [x] Perfil `/personas/[personId]` con cabecera, foto rápida, datos y estado vacío de recuerdos.
- [ ] Barra superior móvil con campana.
- [ ] Vincular, cancelar solicitud, `relationStatus` de 4 estados y «Agregar y vincular» atómico.
- [ ] Invitar por correo (`POST /email-invitations`).
- [ ] Recuerdos reales en el perfil (con módulo de Recuerdos).
- [ ] Vista de red (`GET /persons/graph`).
