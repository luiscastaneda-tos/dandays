# Pantalla · Privacidad

Guía para `features/account/`. Antes de tocar código, lee:
- `docs/FRONTEND.md`: reglas, reducers en `*.reducer.ts` y catálogo de componentes.
- `docs/contratos/PRIVACIDAD.md`: endpoints, columnas nuevas y efectos en la búsqueda y las solicitudes.
- El lienzo Design (https://claude.ai/artifact/XnWLsiA3RgE2ngLdHZhCyh), tableros:
  - `Privacidad` ("Privacidad · escritorio");
  - `M-Privacidad` ("Privacidad · celular");
  - `Privacidad-Estados` ("Privacidad · estados y efectos").

Estado: **implementado** en `frontend/src/features/account/` y `app/(app)/cuenta/privacidad/page.tsx`.

## Ruta

| URL | Pantalla |
|---|---|
| `/cuenta/privacidad` | Privacidad (`routes.accountPrivacy`, ya existe) |

Se entra desde el menú de cuenta. En celular, el encabezado es "‹ Privacidad".

## Cómo guarda

- **No hay botón Guardar.** Cada cambio se guarda en cuanto se hace: `PATCH /me/privacy` con solo el campo que cambió.
- **Optimista:** el control cambia al instante y la tarjeta muestra "Guardando…" junto al título.
- **Éxito:** toast "Guardamos tu privacidad".
- **Error:** el control **regresa** a como estaba y la tarjeta muestra un `InlineAlert`: "No pudimos guardar el cambio y lo regresamos como estaba. Inténtalo otra vez."
- Mientras una tarjeta guarda, sus controles se deshabilitan; las demás tarjetas siguen activas.
- El estado vive en un reducer (`privacy.reducer.ts`) con acciones `change`, `saved`, `failed` y el valor confirmado para poder revertir.

## Escritorio · `Privacidad`

- **Título:** "Privacidad".
- **Subtítulo:** "Quién puede encontrarte y conectarse contigo. Se guarda en cuanto lo cambias."
- Dos columnas: tarjetas a la izquierda y, a la derecha, la tarjeta fija "Esto siempre es privado".

### 1. Quién puede encontrarte

- "Cuando alguien busca personas en «Agregar persona»."
- Opciones (radio en tarjeta, `role="radiogroup"`):

| Opción | Texto | Valor |
|---|---|---|
| Por tu nombre o tu usuario | "Cualquiera en Dandays puede encontrarte al buscar personas." | `name_or_username` (por defecto) |
| Solo por tu usuario exacto | "Tienen que escribir tu usuario completo. Así solo te encuentra quien ya te conoce." | `username_only` |

- **"ASÍ QUEDA":** caja de vista previa debajo, que cambia con la opción elegida:
  - Con `username_only`: "✗ Ya no te encuentran por tu nombre" / "✓ Solo si escriben tu usuario completo: «@ana.ruiz»".
  - Con `name_or_username`: "✓ Te encuentran si buscan «Ana Ruiz»" / "✓ Te encuentran si buscan «@ana.ruiz»".
  - Usa el `displayName` y el `username` reales del usuario.

### 2. Quién puede mandarte solicitudes

- "Para vincularse contigo."

| Opción | Texto | Valor |
|---|---|---|
| Cualquiera que te encuentre | "Te llega la solicitud y tú decides si la aceptas." | `anyone` (por defecto) |
| Nadie por ahora | "No te pueden mandar solicitudes nuevas. Las que ya tienes pendientes se quedan en Avisos." | `nobody` |

- Pasar a **Nadie por ahora** pide confirmación antes de guardar (ver Estados). Regresar a "Cualquiera" se guarda directo.

### 3. Tu red

- Interruptor **Mostrar tus vínculos en la red** (`role="switch"`).
- Texto: "En la vista de red de otras personas aparece una línea entre tú y alguien más solo si se tienen vinculados mutuamente."
- Termina con el estado actual: "Ahora sí se muestran." / "Ahora no se muestran."
- Valor `showNetwork`, por defecto `true`.

### 4. Bloqueos

- "Personas bloqueadas" / "Bloquear a alguien para que no te encuentre ni te mande solicitudes."
- Píldora **Próximamente**, sin acción (tabla `user_blocks` pendiente).

### Tarjeta lateral · "Esto siempre es privado"

Solo informativa, con ícono por renglón:
- 🔒 "Tus recuerdos solo los ve quien tú elijas, rama por rama o recuerdo por recuerdo."
- 👥 "Si mencionas a alguien en un recuerdo, no le das acceso: solo tú lo ves."
- 🏷 "Los apodos, fotos y etiquetas que pones a tus personas solo los ves tú."
- ✉ "Tu correo nunca se muestra a nadie."

(Íconos del set de la app, no emojis.)

## Celular · `M-Privacidad`

- Una columna: las cuatro tarjetas y al final "Esto siempre es privado".
- Subtítulo corto: "Se guarda en cuanto lo cambias."
- Los toasts aparecen arriba de la barra inferior.

## Estados · `Privacidad-Estados`

| Estado | Qué se ve |
|---|---|
| Cargando | Esqueleto con las cuatro tarjetas. Normalmente no se ve: la página lee `GET /me/privacy` en el servidor. |
| Guardando | "Guardando…" junto al título de la tarjeta; controles de esa tarjeta deshabilitados. |
| Guardado | Toast "Guardamos tu privacidad". |
| Error al guardar | El control regresa y aparece el `InlineAlert` de arriba. |
| Confirmar "Nadie por ahora" | Diálogo "¿Pausar las solicitudes?" con "Nadie podrá mandarte solicitudes nuevas para vincularse contigo. Las {n} que tienes pendientes se quedan en Avisos y puedes aceptarlas cuando quieras. Tú sí puedes seguir mandando solicitudes." Botones "Cancelar" / "Pausar solicitudes". Si `pendingIncomingRequests` es 0, se omite la frase de las pendientes. "Cancelar" deja la opción como estaba. |
| Error al cargar | `StatusPanel`: "No pudimos cargar tu privacidad", "Revisa tu conexión e inténtalo otra vez." y "Reintentar". |

### Efectos en otras pantallas (también en `Privacidad-Estados`)

- **Agregar persona, buscando por nombre** a alguien con `username_only`: no aparece. Si no hay nadie más: "Nadie con ese nombre" / "Si conoces a esa persona, pídele su usuario o invítala por correo."
- **Agregar persona, resultado de alguien con solicitudes pausadas:** se ve, con la píldora **No recibe solicitudes** en lugar del botón para mandar solicitud (`acceptsRequests: false`). Se puede agregar como persona sin vínculo.
- Si aun así la solicitud falla con `LINK_REQUESTS_PAUSED` (cambió entre la búsqueda y el clic): `InlineAlert` "Esta persona no está recibiendo solicitudes por ahora."

## Textos (`features/account/copy.ts`, sección `privacy`)

Todos los textos citados arriba, más:
- "Guardando…", "Guardamos tu privacidad".
- "Ahora sí se muestran." / "Ahora no se muestran."
- En `features/persons/copy.ts`: "No recibe solicitudes", "Nadie con ese nombre", "Si conoces a esa persona, pídele su usuario o invítala por correo.", "Esta persona no está recibiendo solicitudes por ahora."

## Accesibilidad

- Cada grupo de opciones es un `fieldset` con `legend` (el título de la tarjeta), o `role="radiogroup"` con `aria-labelledby`.
- El interruptor usa `role="switch"` y `aria-checked`; su texto descriptivo va en `aria-describedby`.
- "Guardando…" y el toast se anuncian con `role="status"`; el error con `role="alert"`.
- Al revertir por error, el foco se queda en el control.

## Checklist

- [x] La página lee `GET /me/privacy` en el servidor y pasa el objeto al componente cliente.
- [x] Un PATCH por cambio, con solo el campo cambiado; revertir con el último valor confirmado.
- [x] La confirmación solo aparece al pasar a "Nadie por ahora".
- [x] La vista previa "ASÍ QUEDA" usa el nombre y usuario reales.
- [x] Reducer con pruebas: cambio, guardado, error y revertir; dos tarjetas guardando a la vez.
- [x] Agregar persona muestra "No recibe solicitudes" y maneja `LINK_REQUESTS_PAUSED`.
- [x] Bloqueos como "Próximamente", sin acción.
