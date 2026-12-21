# Pantallas · Ramas y recuerdos

Guía de pantallas para `features/memories/`. Antes de tocar código, lee:
- `docs/FRONTEND.md`: reglas, reducers en `*.reducer.ts` y catálogo de componentes.
- `docs/contratos/RECUERDOS.md`: endpoints, respuestas, permisos y errores.
- El lienzo Design, sección "Dandays nuevo · Recuerdos y ramas" (https://claude.ai/artifact/XnWLsiA3RgE2ngLdHZhCyh). Cada pantalla de este documento nombra su tablero.

Estado: **Implementado completo (Bloques 1, 2 y 3)** — `/recuerdos` (ramas + línea de tiempo `?vista=tiempo`), `/recuerdos/compartidos`, `/recuerdos/compartidos/[userId]`, `/recuerdos/ramas/[folderId]`, `/recuerdos/[memoryId]` (comentarios, me gusta, visor `?foto=`, compartir ramas/recuerdos), avisos nuevos en `/avisos` y recuerdos reales dentro de `/personas/[personId]`.

## Rutas y ubicación

| Ruta | Pantalla | Tablero |
|---|---|---|
| `/recuerdos` | Mis recuerdos: ramas de primer nivel y agregados recientemente | `Recuerdos`, `M-Recuerdos` |
| `/recuerdos?vista=tiempo&anio=2025&rama=<id>` | Línea de tiempo (prueba) | `Linea-Tiempo` |
| `/recuerdos/compartidos` | Compartidos conmigo, agrupado por persona | `Compartidos` |
| `/recuerdos/compartidos/[userId]` | Todo lo que me compartió una persona ("Ver todo") | Lista de `Compartidos` |
| `/recuerdos/ramas/[folderId]` | Dentro de una rama | `Rama`, `M-Rama` |
| `/recuerdos/[memoryId]` | Detalle del recuerdo | `Recuerdo`, `M-Recuerdo` |
| `/recuerdos/[memoryId]?foto=<mediaId>` | Visor de foto encima del detalle | `Foto` |

- El visor de foto usa `?foto=` y no una ruta propia: así se puede compartir el enlace y el botón de volver cierra el visor.
- Las pestañas "Mis recuerdos" y "Compartidos conmigo" son **enlaces** entre `/recuerdos` y `/recuerdos/compartidos`, no estado local.
- La vista Ramas o Línea de tiempo vive en `?vista=`.
- Agrega las rutas a `lib/routes.ts`.

**Estructura sugerida:**
- `features/memories/`: `queries.ts`, `actions.ts`, `schemas.ts`, `hooks/` y `components/`.
- El diálogo de compartir vive en `features/memories/components/share/`. No importa nada de `features/persons`: las personas y etiquetas para elegir se piden con su propio query (`GET /persons`, `GET /tags`).
- Primitivas neutrales nuevas en `components/`. Revisa antes si ya existen:
  - `SegmentedControl`: pestañas Ramas / Línea de tiempo, años.
  - `Breadcrumbs`: migas de pan con `aria-current`.
  - `AvatarStack`: caritas encimadas con "+N".
  - `Chip` con botón de quitar.
  - `Lightbox`: visor con flechas y teclado.
  - `DropZone`: arrastrar y elegir varios archivos.
  - `ProgressBar`.
  - `Skeleton`.
  - `EmptyState`: si `StatusPanel` no alcanza.
  - `Menu`: menú ⋯ con roles `menu` y `menuitem`.
  - `Switch`.

## 1. Mis recuerdos (`/recuerdos`) · `Recuerdos`, `M-Recuerdos`

- **Arriba:**
  - El título "Recuerdos" y un buscador. El buscador queda deshabilitado con "Próximamente", porque no hay endpoint de búsqueda.
  - Las pestañas Mis recuerdos / Compartidos conmigo.
  - El cambio de vista Ramas / Línea de tiempo.
- **Botones:**
  - "Nueva rama" (secundario).
  - "Nuevo recuerdo" (principal), que solo aparece si ya hay al menos una rama.
  - En celular, un botón flotante **+** abre una hoja con las dos opciones.
- **Ramas · N:** cuadrícula de 4 columnas en escritorio y lista de filas en celular. Al final va una tarjeta punteada "Nueva rama".
  - Cada tarjeta muestra la portada, el nombre, "18 recuerdos · 3 ramas", la etiqueta de privacidad y las caritas de quién la ve, y el menú ⋯ (sección 3).
  - **Etiqueta de privacidad**, según `access.mode`:
    - `private`: candado, "Solo tú".
    - `shared`: personas, "Compartida".
    - `inherited`: personas, "Heredada".
    - `inheritsAccess = false`: candado, "No hereda".
- **Agregados recientemente:** 4 tarjetas de recuerdo.
- **Primera vez, sin ramas:** solo el estado vacío "Empieza con una rama" con "Crear mi primera rama". No se muestran recientes ni "Nuevo recuerdo".
- **Datos:** `GET /folders` y `GET /memories?sort=recent&limit=4`, en paralelo y en el servidor.

## 2. Dentro de una rama (`/recuerdos/ramas/[folderId]`) · `Rama`, `M-Rama`

- **Migas de pan:** "Mis recuerdos › Familia". Para un invitado empiezan en "Compartido por Diego".
- **Encabezado:**
  - Portada grande, nombre y "18 recuerdos · 3 ramas · creada el 3 mar 2025".
  - Privacidad y caritas, solo para el dueño.
  - Botones: Compartir, Nueva subrama, Nuevo recuerdo y ⋯.
  - Se muestran solo los que permite `viewer.can*`.
- **Ramas · N:** filas compactas con miniatura y etiqueta de privacidad.
- **Recuerdos · N:** tarjetas con orden "Más recientes" o "Fecha del recuerdo" (`sort=recent|happened`, en la URL `?orden=`). Carga más con cursor al llegar al final.
  - Cada tarjeta muestra: fecha, título en serif, `excerpt` (ya viene recortado a 80 caracteres), íconos con fotos, comentarios y me gusta, las caritas (solo dueño) y la etiqueta de privacidad.
- **Rama vacía:** "«Cumpleaños» está vacía", con Nuevo recuerdo y Nueva subrama.
- **404:** "Esta rama ya no está disponible", con "Volver a Recuerdos".

## 3. Administrar ramas · `Rama-Dialogos`

- **Nueva rama** (`Modal`):
  - Nombre (1 a 80 caracteres) y "Dentro de", un selector de ramas que viene precargado con la rama actual.
  - Un aviso azul: "Heredará quién ve «Familia»: Mamá, Diego, Lupita y 2 más". Sale de `GET /folders/:parentId` → `access`.
- **Menú ⋯:** Cambiar nombre, Cambiar portada, Compartir, Mover a otra rama y Eliminar rama (en rojo, con la nota "Solo se puede eliminar si está vacía").
- **Cambiar nombre:** el mismo diálogo, solo con el nombre.
- **Mover:**
  - Selector de rama destino, donde aparecen deshabilitadas la propia rama y sus subramas.
  - Antes de confirmar avisa: "Al moverla cambiará quién la ve".
  - Si el backend responde `INVALID_FOLDER_MOVE`, se muestra en el campo.
- **Portada:**
  - Vista previa grande y cuadrícula de fotos de `GET /folders/:id/cover-options`, con carga paginada.
  - Si no hay portada elegida, la nota dice "Sin portada se usa la foto más reciente".
  - Botones "Quitar portada" (`mediaId: null`) y "Guardar".
  - "Subir otra imagen" no se construye todavía (Pendientes del contrato).
- **Eliminar:**
  - `ConfirmDialog` destructivo: "¿Eliminar «Mudanzas»? Quienes la tenían compartida dejarán de verla."
  - Si responde `FOLDER_NOT_EMPTY`, se muestra el estado "No se puede eliminar" con los conteos que devuelve.

## 4. Nuevo recuerdo, estilo publicación · `Recuerdo-Nuevo`

Es una ventana (`Modal`; en celular, a pantalla completa). Tiene tres estados en el tablero: vacío, con todo agregado y subiendo.

**Composición:**
- Arriba: avatar y nombre del usuario. Debajo, la **rama como botón** (como el "público" de una publicación), que abre el selector de ramas. Viene precargada con la rama actual, o con la última usada si se abre desde la raíz.
- Al lado de la rama, las caritas de quién la ve, para que se entienda quién verá el recuerdo.
- **Línea de privacidad:** debajo, «Solo tú lo verás.» o «Lo verán: Diego, Lupita y 3 más.», con la nota de que hereda de la rama y que al crearlo se puede compartir con más personas desde «Privacidad». No se eligen permisos dentro de la ventana: quién lo ve depende de la rama y se amplía después en el detalle.
- **Título:** campo sin borde, en letra serif grande, con el texto de ejemplo "Ponle un título". Es obligatorio.
- **Descripción:** campo sin borde, con el texto de ejemplo "¿Qué pasó ese día, Ana? (opcional)". **Siempre visible.**
- **Barra "Agrega a tu recuerdo":** cinco botones de solo ícono, cada uno con su `aria-label` y su tooltip:
  - **Fotos:** abre el selector de archivos del sistema, con `multiple`, y acepta los tipos del contrato. Los archivos elegidos se ven como miniaturas, con "+N" si son muchos y un botón + para agregar más.
  - **Fecha:** muestra un selector de fecha. Al elegirla aparece la ficha "14 dic 2025 ✕".
  - **Lugar:** campo de texto (sin Google Maps por ahora). Aparece la ficha "📍 Casa de la abuela ✕".
  - **Emoción:** «¿Cómo te sentiste?» con fichas 😊 Feliz, 😢 Triste, 😠 Enojado, 🥹 Nostálgico, 🙏 Agradecido y 🤩 Emocionado (una sola). Aparece la ficha "😊 Feliz ✕" y en el detalle se muestra «Se sintió feliz».
  - **Personas:** buscador de mis personas (`GET /persons?q=`) con selección múltiple. Aparece la ficha "Mamá, Diego y Lupita ✕".
    - Abajo: «¿No está en tu lista? · Agregar persona nueva». Abre encima el mismo diálogo «Agregar persona» de `/personas` (vía `PersonQuickCreateProvider` + `GlobalCreatePersonDialog` en el layout, para no importar `features/persons` desde `features/memories`). Al guardarla queda etiquetada en el recuerdo.
- Al quitar una ficha, ese dato se borra y su botón de la barra se desmarca.
- **"Crear recuerdo":** deshabilitado mientras no haya título. Si hay archivos elegidos, dice "Crear recuerdo · 5 archivos".

**Al crear:**
1. `POST /memories` con título, descripción, fecha, lugar, `emotion` y `mentionPersonIds`.
2. Si no hay archivos: se cierra la ventana, aviso emergente "Recuerdo creado" y se navega al detalle.
3. Si hay archivos, la ventana cambia al panel **"Subiendo a «…»"** (sección 6).

**Editar** abre la misma ventana con los datos cargados:
- `PATCH /memories/:id`; las personas se guardan con `PUT /memories/:id/mentions`.
- En modo editar no aparece el botón Fotos: las fotos se agregan desde el detalle.
- Mover de rama se hace con el botón de la rama, y avisa que cambia quién lo ve.

**Errores:**
- `VALIDATION_ERROR`: el mensaje va junto a cada campo.
- `NOT_FOUND` de la rama: "Esa rama ya no existe, elige otra".

## 5. Detalle del recuerdo (`/recuerdos/[memoryId]`) · `Recuerdo`, `M-Recuerdo`

- **Arriba:** migas de pan y los botones Privacidad (solo dueño: candado o personas + «Solo tú» / «Diego, Lupita y 3 más»), Compartir, Agregar fotos y ⋯, según `viewer.can*`. Privacidad y Compartir abren el mismo diálogo de quién lo ve.
- **Menú ⋯ (dueño):** Editar, Elegir portada, Mover a otra rama y Eliminar recuerdo (`ConfirmDialog`: "Se borrarán sus fotos, comentarios y me gusta").
- **Tarjeta principal:**
  - Título en serif.
  - Fecha, lugar y rama, cada uno con su ícono.
  - **Galería:** la portada grande con la marca "Portada" y 4 miniaturas; la última muestra "+N" y abre el visor.
  - Descripción completa.
  - "Aparecen": fichas con avatar (solo para el dueño).
  - Barra de me gusta: botón "Me gusta · 15", caritas y "8 comentarios".
- **Comentarios:**
  - Lista con burbujas. Los comentarios hechos en una foto muestran "En una foto", con una miniatura que abre el visor en esa foto.
  - Campo "Escribe un comentario…" con botón de enviar.
  - Debajo, la nota "Los comentarios no se pueden editar una vez publicados".
  - Al comentar, el comentario aparece en la lista de inmediato, sin esperar al servidor.
  - Borrar está en ⋯ de cada comentario, si viene `canDelete`.
- **Columna derecha** (en celular va debajo):
  - **Quién lo ve** (solo dueño): caritas, "7 personas", "Heredado de Familia · 5 ven y comentan" y "Diego y Lupita suben fotos". "Administrar" abre Compartir.
  - **Aportaciones · 24:** quién subió qué, y "Ocupa 182 MB de tu espacio" (solo dueño).
- **Me gusta:** se marca en pantalla de inmediato y, si el servidor falla, se revierte con un aviso emergente.
- **404:** "Este recuerdo ya no está disponible".

## 6. Subir archivos · tercer panel de `Recuerdo-Nuevo`

Se abre al crear un recuerdo con archivos, o con "Agregar fotos" desde el detalle (en ese caso, primero se abre el selector de archivos).

1. Se valida en el navegador: tipo, tamaño por tipo y máximo 20 por lote. Los que no pasan aparecen con su error y no se envían.
2. `POST /memories/:id/media/uploads` con todo el lote.
   - Si responde `PLAN_LIMIT_REACHED`, se muestra el estado "Ya no tienes espacio" con "Mejorar plan" y "Ver mi espacio", y no se sube nada.
3. Se suben **3 archivos a la vez** con `uploadFileToSignedUrl('memories', path, token, file)`. Al terminar cada uno se llama a `POST /media/:mediaId/complete`.
4. Cada fila de la lista muestra un ícono por tipo, el nombre, el tamaño y su estado: **Listo**, **porcentaje con barra**, **En espera**, o **error con "Reintentar"**. Reintentar vuelve a subir al mismo `path`; si la URL ya venció, se pide otra.
5. **Tu espacio:** barra de espacio usado y total, que sale de `useProfile()` y se refresca al terminar.
6. Pie de la ventana: "2 de 5 listos", "Seguir después" (cierra la ventana; lo que ya subió se queda) y "Ver recuerdo".
7. Si se cierra con subidas a medias, primero se pregunta "¿Cancelar las subidas pendientes?". Al confirmar se llama a `DELETE /media/:id` para cada `pending`.

## 7. Visor de foto (`?foto=<mediaId>`) · `Foto`

- Fondo oscuro, la foto centrada, flechas a los lados, "3 de 24" arriba y X para cerrar.
- Teclado: ← y → cambian de foto, Esc cierra. El foco queda atrapado dentro del visor y al cerrar regresa a la miniatura que lo abrió.
- **Panel derecho** (en celular, una hoja desde abajo):
  - Quién subió la foto y cuándo.
  - "En la foto": las menciones de esa foto.
  - Me gusta de la foto y sus comentarios (`?mediaId=`), con su propio campo para comentar.
- **Menú ⋯:**
  - Usar como portada del recuerdo.
  - Usar como portada de «rama». Solo se muestra si la foto cumple la regla de herencia; si no, el backend responde `INVALID_COVER` y se avisa.
  - Etiquetar personas (pendiente: depende del endpoint de menciones por foto).
  - Descargar.
  - Eliminar foto, en rojo. Solo si `canDelete`, con la nota "La subió Diego. Solo tú, como dueña del recuerdo, puedes eliminarla".
- Videos y audios usan `<video controls>` y `<audio controls>` en lugar de la imagen.

## 8. Compartir · `Compartir`

Una sola ventana con dos variantes:

**Rama:**
- Buscador "Agrega personas o etiquetas", que mezcla resultados de `GET /persons?q=` y `GET /tags`.
- Interruptor **"Heredar de «Familia»"** (`inheritsAccess`). No aparece en ramas de primer nivel.
- **Agregadas aquí:** cada fila tiene un candado con "Ve y comenta" (en ramas no se elige el nivel) y una ✕ para quitar.
- **Heredadas de «Familia»:** solo lectura, un poco transparentes.
- Aviso: "En las ramas todos ven y comentan. Para que alguien suba fotos, invítalo desde un recuerdo."

**Recuerdo:**
- Cada persona tiene un selector: **"Ve y comenta"** o **"Sube fotos"** (con su explicación), más "Quitar acceso".
- Las etiquetas solo pueden tener "Ve y comenta".
- Las heredadas se resumen en una línea: caritas, "5 personas ven y comentan" y "Ver".
- Aviso amarillo si alguien sube fotos: "Lo que suban Diego y Lupita ocupa tu espacio."

**En las dos:**
- Las personas sin cuenta llevan la nota "Aún sin vincular · lo verá cuando se vincule".
- Pie: "Les llegará un aviso" y "Guardar".
- Al guardar se envía `PUT …/access` con el conjunto completo. Aviso emergente "Cambios guardados" y se actualizan la privacidad y las caritas de la pantalla.
- Cerrar con cambios sin guardar pregunta antes.

## 9. Compartidos conmigo (`/recuerdos/compartidos`) · `Compartidos`

- Un grupo por persona:
  - avatar, nombre y "Hermano · te compartió 1 rama y 3 recuerdos";
  - "Ver todo" lleva a `/recuerdos/compartidos/[userId]`;
  - fila de hasta 4 tarjetas.
- **Tarjetas:**
  - De rama: sin menú ⋯.
  - De recuerdo: con la etiqueta de lo que puedo hacer, "Ves y comentas" (lila) o "Puedes subir fotos" (verde).
  - Las tarjetas no muestran caritas: un invitado no ve quién más tiene acceso.
- Carga más grupos con cursor.
- **Vacío:** "Aún nadie te ha compartido", con "Ir a Personas".

## 10. Línea de tiempo (`?vista=tiempo`) · `Linea-Tiempo` (prueba)

- Filtros por rama en chips: "Todas las ramas", las 3 primeras y "Más ▾". Las pestañas de año salen de `GET /memories/years`.
- Línea vertical con un punto por recuerdo, la fecha corta a la izquierda y la tarjeta horizontal: portada, título, ruta de la rama, `excerpt`, conteos y privacidad.
- Agrupada por mes; carga más al bajar.
- Los recuerdos sin fecha se agrupan por la fecha en que se crearon, con la nota "Sin fecha exacta".

## Estados de la interfaz · `Recuerdos-Estados`

| Estado | Dónde | Qué se ve |
|---|---|---|
| Primera vez | `/recuerdos` sin ramas | "Empieza con una rama" y "Crear mi primera rama". |
| Rama vacía | Dentro de una rama | "«X» está vacía", con Nuevo recuerdo y Nueva subrama. |
| Compartidos vacío | `/recuerdos/compartidos` | "Aún nadie te ha compartido" e "Ir a Personas". |
| Cargando | Todas las listas | Tarjetas esqueleto en `<Suspense>`; no hay spinner de página completa. |
| Error | Todas las listas | "No pudimos cargar tus recuerdos" y "Reintentar". |
| Sin espacio | Subir | "Ya no tienes espacio", "Mejorar plan" y "Ver mi espacio". |
| Sin acceso o borrado | Rama, recuerdo o visor | "Ya no está disponible" y "Volver a Recuerdos". |
| Rama con contenido | Eliminar rama | "No se puede eliminar: tiene N ramas y M recuerdos. Muévelos o elimínalos primero." |

## Accesibilidad

- La privacidad se comunica con **ícono y texto**, nunca solo con color.
- Las tarjetas son un solo `<a>` con el título como nombre accesible. El menú ⋯ es un `<button>` aparte, fuera del enlace.
- Cada `AvatarStack` lleva un `aria-label` como "Lo ven Mamá, Diego, Lupita y 2 más".
- Los botones de solo ícono (barra del creador de recuerdos, ⋯, flechas del visor) llevan `aria-label`.
- Cada fila de subida anuncia su estado con `aria-live="polite"`. El error se lee junto con el nombre del archivo.
- Las ventanas y el visor atrapan el foco y se cierran con Esc.

## Orden de construcción (flujos reales, sin mocks)

Se construye siempre **backend real + frontend conectado** en 3 bloques verticales:
1. Bloque 1: ramas, recuerdos, subida de archivos en lote (`memories` bucket), portadas y menciones.
2. Bloque 2: comentarios, me gusta (recuerdo y foto), compartir y nuevos avisos (`folder_shared`, `memory_shared`, `memory_collaboration_invited`).
3. Bloque 3: compartidos conmigo, línea de tiempo y recuerdos con una persona en `/personas/[personId]`.

## Checklist

- [x] Rutas en `lib/routes.ts` y enlace "Recuerdos" activo en la navegación.
- [x] `/recuerdos` con ramas, recientes, primera vez y botón flotante en celular.
- [x] Rama: migas de pan, encabezado, subramas, recuerdos con orden y carga por cursor.
- [x] Diálogos de rama: crear, renombrar, mover, portada y eliminar, con sus errores.
- [x] Creador de recuerdos estilo publicación, en modo crear y editar.
- [x] Subidas por lote: validación, 3 a la vez, reintentar, cancelar y sin espacio.
- [x] Detalle: galería, "Quién lo ve", aportaciones, me gusta (optimista + modal de quién dio me gusta) y comentarios (optimista + borrado + «En una foto»).
- [x] Visor de foto con teclado, menú de portada/descarga/eliminar y comentarios + me gusta por foto.
- [x] Compartir rama y recuerdo, con interruptor de herencia, buscador de personas/etiquetas y niveles por persona.
- [x] Compartidos conmigo (`/recuerdos/compartidos`) y "Ver todo" (`/recuerdos/compartidos/[userId]`).
- [x] Línea de tiempo (`?vista=tiempo&anio=&rama=`) con filtros por rama y año y agrupación por mes.
- [x] Todos los estados de la interfaz y la accesibilidad de arriba.
- [x] Avisos nuevos en `/avisos` (`folder_shared`, `memory_shared`, `memory_collaboration_invited`) con su ruta de destino y degradación a `unavailable`.
- [x] Recuerdos reales con filtros (`Todos` / `Tuyos` / `De …`) dentro de `/personas/[personId]`.
