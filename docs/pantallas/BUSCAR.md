# Pantalla · Buscar recuerdos y ramas

Guía para `features/memories/`. Antes de tocar código, lee:
- `docs/FRONTEND.md`: reglas, reducers en `*.reducer.ts` y catálogo de componentes.
- `docs/contratos/BUSCAR.md`: endpoint, permisos y respuesta.
- El lienzo Design, sección "Dandays nuevo · Buscar recuerdos y ramas" (https://claude.ai/artifact/XnWLsiA3RgE2ngLdHZhCyh): tableros `Buscar`, `M-Buscar` y `Buscar-Estados`.

Estado: **implementado**. El campo "Buscar recuerdos y ramas" de `MemoriesHeaderBar` está activo en `/recuerdos` y `/recuerdos/compartidos`.

## Ruta y URL

| URL | Pantalla |
|---|---|
| `/recuerdos?q=abuela` | Resultados en todo (Míos y Compartidos) |
| `/recuerdos?q=abuela&en=mios` | Solo míos |
| `/recuerdos?q=abuela&en=compartidos` | Solo compartidos conmigo |

- La búsqueda vive en la URL para que el botón de regresar del navegador vuelva a los resultados después de abrir un recuerdo.
- Se actualiza con `router.replace` (no agrega una entrada al historial por cada letra).
- Si `q` tiene menos de 2 caracteres, se ignora y se ve la vista normal.
- Agrega `memoriesSearch(q, en?)` a `lib/routes.ts`.

## Cómo se activa

- Busca **desde 2 caracteres**, **300 ms** después de dejar de escribir.
- El campo usa `SearchInput` con un botón **×** para limpiar. Si `SearchInput` no lo trae, agregarlo como prop opcional (`onClear`) en el componente neutral.
- **×**, el botón "Limpiar búsqueda" o `Escape` con el foco en el campo: borran `q` y regresan a la vista normal de ramas y recuerdos.
- El campo se busca igual desde `/recuerdos` y desde `/recuerdos/compartidos`. Al escribir en Compartidos, la búsqueda empieza con `en=compartidos`; en los demás casos, con Todo.

## Escritorio · `Buscar`

Mientras hay búsqueda:
- **Encabezado:** "Recuerdos" y el campo con el texto, el foco y la ×.
- **Fila debajo** (reemplaza a las pestañas Mis recuerdos / Compartidos y a la vista Ramas / Línea de tiempo):
  - "Resultados para «abuela»".
  - Selector **Todo / Míos / Compartidos** (`SegmentedControl`, `role="radiogroup"`).
  - A la derecha, botón "Limpiar búsqueda".
- Se ocultan las migas de pan, "Nueva rama" y "Nuevo recuerdo".
- Línea discreta "6 resultados" (`role="status"`, para lectores de pantalla).
- **Ramas · N:** filas compactas en 3 columnas, con portada pequeña, nombre con la coincidencia resaltada y:
  - "En ‹rama padre›" si es subrama;
  - conteo "3 recuerdos · 1 rama";
  - privacidad (`PrivacyBadge`) si es tuya, o "Compartido por ‹nombre›" con su avatar si no.
  - Máximo 6. Si `hasMore`, al final: "Hay más ramas con «abuela». Escribe algo más específico."
- **Recuerdos · N:** la misma tarjeta de recuerdo (`MemoryCard`) en 4 columnas, con:
  - título con la coincidencia resaltada (`<mark>`);
  - ruta de la rama;
  - si la coincidencia no fue en el título, una línea "Lugar: …", "Aparece: …" o "Descripción: …" con la coincidencia resaltada, en lugar del extracto;
  - abajo, la privacidad si es tuyo, o "Compartido por ‹nombre›" si no.
  - "Cargar más" al final si hay `nextCursor`.
- Si una de las dos secciones no tiene resultados, se oculta. Si ninguna tiene, se ve el estado sin resultados.

## Celular · `M-Buscar`

- Tocar el buscador de `/recuerdos` abre el **modo búsqueda**: el encabezado se vuelve el campo (con ×) y un botón "Cancelar" que sale y regresa a la vista normal.
- Chips **Todo / Míos / Compartidos** debajo del campo.
- Ramas y recuerdos en una columna, como filas: portada cuadrada, fecha, título, línea de coincidencia y privacidad o "Compartido por…".
- La barra inferior se queda visible.

## Estados · `Buscar-Estados`

| Estado | Qué se ve |
|---|---|
| Menos de 2 letras | Debajo del campo: "Escribe al menos 2 letras para buscar." Debajo sigue la vista normal. |
| Primera búsqueda, cargando | Esqueleto con la forma de los resultados: 2 filas de rama y 3 tarjetas. |
| Sigues escribiendo | No brinca: los resultados anteriores se quedan **atenuados** (`opacity: .5`), con una barra fina de progreso bajo el campo y un ícono girando dentro del campo. Usar `useTransition` y su `isPending`. |
| Sin resultados | `StatusPanel`: "No encontramos «abuelita»", "Revisa cómo está escrito o prueba con otra palabra: el nombre de una rama, un lugar o alguien que aparezca." y botón "Limpiar búsqueda". |
| Sin resultados en el filtro, pero sí en el otro | "Nada compartido contigo con «abuela»", "Sí aparece en tus propios recuerdos." y botón "Ver en Todo". El backend devuelve `otherScopeHasResults: true` en la misma respuesta (sin segunda consulta). |
| Error | "No pudimos buscar", "Revisa tu conexión e inténtalo otra vez." y "Reintentar". |

**Respuestas viejas:** si llega la respuesta de una búsqueda anterior después de la actual, se descarta (comparar el `q` de la respuesta con el actual).

## Textos (`features/memories/copy.ts`, sección `search`)

- Campo: "Buscar recuerdos y ramas"; botón limpiar: "Limpiar búsqueda".
- "Resultados para «{q}»", "{n} resultado" / "{n} resultados".
- Alcance: "Todo", "Míos", "Compartidos".
- Secciones: "Ramas · {n}", "Recuerdos · {n}".
- Coincidencias: "Lugar:", "Aparece:", "Descripción:".
- "En {rama}", "Compartido por {nombre}".
- Más ramas: "Hay más ramas con «{q}». Escribe algo más específico."
- Mínimo: "Escribe al menos 2 letras para buscar."
- Vacío, filtro vacío y error: los textos de la tabla de estados.

## Accesibilidad

- El campo tiene `aria-label="Buscar recuerdos y ramas"` y `type="search"`.
- El conteo de resultados se anuncia con `role="status"` (sin anunciar cada letra).
- El resaltado usa `<mark>`, no solo color.
- La × y "Cancelar" tienen nombre accesible; `Escape` limpia.
- Al limpiar, el foco se queda en el campo.

## Checklist

- [x] Backend: `GET /search` según `docs/contratos/BUSCAR.md`, con tests.
- [x] `SearchInput` con botón de limpiar opcional.
- [x] `?q=` y `?en=` en `/recuerdos` y en `/recuerdos/compartidos`, con `router.replace`, debounce de 300 ms y mínimo de 2 caracteres.
- [x] Filas de rama y tarjeta de recuerdo con resaltado y línea de coincidencia.
- [x] Estados: menos de 2 letras, primera carga, sigues escribiendo (sin brincos), sin resultados, filtro vacío y error.
- [x] Modo búsqueda en celular con "Cancelar".
- [x] Tests: reducer de búsqueda, función de resaltado (acentos y mayúsculas) y descarte de respuestas viejas.
