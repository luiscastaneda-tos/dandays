# Pantallas · Avisos

Estas pantallas son para quien las implementa en el frontend.

- Contrato del backend: `docs/contratos/AVISOS.md`.
- Diseños: lienzo Design, tableros `Notif-Popover`, `Avisos`, `M-Avisos`, `Accept-Request` y `M-Accept`.

## Rutas y entradas

| Dónde | Qué |
|---|---|
| Campana en el sidebar (escritorio) | Abre el **desplegable**. |
| Campana en barra superior móvil | Lleva directo a `/avisos`. No hay desplegable. |
| `/avisos?filtro=todos\|sin-leer\|solicitudes\|enviadas` | Pantalla completa. `enviadas` es del rediseño (sin implementar). |
| Diálogo «Aceptar solicitud» | Se abre sobre la pantalla actual (desde Avisos o desde Buscar en Dandays cuando hay solicitud entrante). En móvil es una hoja que sube desde abajo. |

El código de avisos vive en `features/notifications`. El diálogo de aceptar vive en `features/persons` porque crea o vincula personas. El aviso solo expone `target.kind` y `linkRequestId`; `app/` compone ambas features sin violar `local/feature-boundaries`.

## Campana

- Muestra un badge con el número de no leídos (`GET /notifications/unread-count`). Si son más de 9, dice «9+». Si son 0, no hay badge.
- Vuelve a consultar cada 5 minutos, al volver a la pestaña (con throttle de 30 s) y después de cualquier acción en avisos.
- `aria-label`: «Avisos, 2 sin leer».

## Desplegable (escritorio)

- Muestra solo los **no leídos**, hasta 5 (`GET /notifications?filter=unread&limit=5`). La pantalla `/avisos` sigue mostrando todos.
- «Marcar todo como leído» vacía la lista del desplegable y deja el estado «Estás al día».
- Arriba: «Avisos» y «Marcar todo como leído».
- Abajo: «Ver todos los avisos», que lleva a `/avisos`.
- Cada aviso tiene el `Avatar` del actor, el texto, el tiempo relativo («Hace 5 min») y un punto morado si no está leído.
- Las solicitudes con `status === "pending"` muestran **Aceptar** y **Rechazar** en la misma fila:
  - **Aceptar** abre el diálogo «Aceptar solicitud» (no acepta directo porque hay que elegir cómo guardar a la persona).
  - **Rechazar** pide confirmación breve en la misma fila («¿Rechazar? Sí · No») y llama a `POST /link-requests/:id/decline`.
- Vacío: «Estás al día», con ícono de campana.
- Se cierra con `Escape` o al hacer clic fuera. El foco regresa a la campana.

## Pantalla `/avisos`

- Filtros: **Todos**, **Sin leer · N**, **Solicitudes · N** y, con el rediseño, **Enviadas · N** (sección siguiente) (los números vienen en `counts: { unread, pendingRequests }` de `GET /notifications`). Son chips que actualizan `?filtro=` en la URL.
- Grupos por fecha local: **Hoy**, **Esta semana** y **Antes**.
- Botón «Ver más avisos» / carga incremental por cursor.
- «Marcar todo como leído» arriba a la derecha.
- Vacíos por filtro:
  - Todos: «Aún no tienes avisos».
  - Sin leer: «Estás al día».
  - Solicitudes: «No tienes solicitudes pendientes».

## Pestaña «Enviadas» (rediseño) · `Avisos-Enviadas`, `M-Avisos-Enviadas`, `Avisos-Enviadas-Estados`

**Diseñado, sin implementar.** El contrato está en `docs/contratos/AVISOS.md` §4.1. Hay que aprobar el cambio en `email_invitations` antes de construirlo.

- **Chip «Enviadas · N»** después de «Solicitudes», con `?filtro=enviadas`. N sale de `counts.sent`. En celular los chips se desplazan de lado y el elegido queda a la vista. En esta pestaña no aparece «Marcar todo como leído», porque no son avisos.
- **Solicitudes de vínculo · N:**
  - avatar con un clip morado, «**Lupita Ruiz** @lupitar» y «Para vincular con tu registro «Lupita» · enviada hace 2 días»;
  - la píldora amarilla «Pendiente» y el botón «Cancelar».
- **Invitaciones por correo · N:**
  - ícono de sobre, el correo enmascarado «t•••@correo.com» y «Invitación para «Abuela Tere» · enviada hoy a las 10:30»;
  - «Reenviar» y «Cancelar».
  - Si todavía no se puede reenviar, «Reenviar» va deshabilitado con «Podrás reenviar mañana a las 10:30» debajo, a partir de `canResendAt`.
- **Nota al final:** «Por privacidad no te avisamos cuando alguien crea su cuenta con tu invitación. Cuando la tenga, búscala por su @usuario para vincularla».
- **Celular:** cada fila pone el texto arriba y los botones abajo, a lo ancho.
- **Confirmaciones:**
  - **Cancelar solicitud:** «¿Cancelar la solicitud a @lupitar?» y «Lupita Ruiz ya no la verá en sus avisos y tu registro «Lupita» vuelve a quedar sin cuenta. Puedes enviarla otra vez después». Botones «Volver» y el rojo «Cancelar solicitud». Al confirmar: aviso emergente «Solicitud cancelada» y la fila desaparece.
  - **Cancelar invitación:** «¿Quitar esta invitación?» y «Dejará de aparecer en «Enviadas» y no podrás reenviarla desde aquí. **El correo que ya le llegó no se puede borrar**». Botón rojo «Quitar invitación».
  - **Reenviar:** si `needsEmailToResend`, se abre «Reenviar a «Pau»» con «Por privacidad no guardamos el correo completo. Escríbelo otra vez», el campo «Correo de Pau» y la ayuda «Debe coincidir con p•••@correo.com». Si no, se reenvía directo. En los dos casos aparece el aviso emergente neutro «Si aún no tiene cuenta, le reenviamos la invitación».
- **Límite alcanzado** (`429 EMAIL_INVITATION_LIMIT_REACHED`): un aviso en línea, amarillo para el límite por destinatario («Ya enviaste una invitación a t•••@correo.com en las últimas 24 horas. Para evitar spam, podrás reenviarla mañana a las 10:30») y rojo para el de 20 por día («Llegaste al límite de 20 invitaciones por correo de hoy»).
- **Estados:**
  - Cargando: tres filas esqueleto.
  - Vacío: «No tienes invitaciones pendientes enviadas», «Aquí verás las solicitudes de vínculo y las invitaciones por correo que mandes» y el botón «Ir a Personas».
  - Error: «No pudimos cargar tus enviadas» y «Reintentar».

## Al tocar un aviso

1. Si no está leído, se llama a `POST /notifications/:id/read` y se actualiza optimísticamente en pantalla.
2. Se actúa según `target.kind`:

| `target.kind` | Acción |
|---|---|
| `link_request` | Si `status === "pending"`, abre el diálogo «Aceptar solicitud». Si no, muestra estado en gris sin botones: «Ya aceptaste» (`accepted`), «Rechazaste» (`declined`) o «Solicitud cancelada» (`canceled`). |
| `person` | Navega a `/personas/[personId]`. |
| Cualquier otro | Solo se marca leído. |

Textos por tipo activo:
- `invitation_received`:
  - Con `theirLabel`: «**Diego Martínez** te agregó a sus personas como «Hermana» y quiere conectar contigo.»
  - Sin `theirLabel`: «**Diego Martínez** quiere conectar contigo.»
- `invitation_accepted`:
  - Con `personDisplayName`: «**Carmen Ruiz** aceptó conectar contigo. Ahora está vinculada a «Mamá».»
  - Sin `personDisplayName`: «**Carmen Ruiz** aceptó conectar contigo.»
- Si `actor` es `null`, se muestra «Alguien».

*(Nota: las invitaciones por correo no generan avisos al registrarse para proteger la privacidad de quien crea cuenta; los avisos de recuerdos llegarán con el módulo de Recuerdos.)*

## Diálogo «Aceptar solicitud»

Los datos vienen de `GET /link-requests/:id`.

- Encabezado: `Avatar`, nombre y `@usuario` de quien envía, y el texto «Te agregó a sus personas como «Hermana» y quiere conectar contigo» (o sin parentesco si `theirLabel` es `null`).
- Pregunta: «¿Quién es Diego para ti?» con dos opciones tipo radio:
  1. **Ya lo tengo en mis personas:** lista de `suggestions` (personas sin cuenta). La que tiene `matchesName` aparece primero, marcada «Coincide con su nombre» y preseleccionada. Incluye buscador (`GET /persons?linked=false&q=`). Debajo: «Conservas su apodo, foto, etiquetas y recuerdos de ‹Diego›».
  2. **Agregarlo como persona nueva:** campos opcionales de Apodo (placeholder su nombre de Dandays, con ayuda «Sin apodo verás su nombre de Dandays») y Parentesco.
- Si no hay sugerencias, se preselecciona «Agregarlo como persona nueva».
- Si `alreadyLinkedPerson` no es `null`: no se muestran las opciones radio; se muestra «Ya lo tienes como «Diego»» y un único botón «Aceptar y conectar» que manda `{ mode: "already_linked" }`.
- Botones: **Rechazar** (izquierda, secundario/ghost) y **Aceptar y conectar** (derecha, primario). El principal se deshabilita si se eligió «Ya lo tengo» sin seleccionar ninguna persona.
- Al terminar:
  - Aceptar: toast «Ahora estás conectado con Diego», se cierra el diálogo y se refrescan la lista y el contador.
  - Rechazar: toast «Solicitud rechazada», se cierra el diálogo y se refrescan la lista y el contador.
- Errores:
  - `LINK_REQUEST_NOT_PENDING`: «Esta solicitud ya no está disponible». Se cierra el diálogo y se refresca la lista.
  - `PERSON_ALREADY_LINKED`: «Esa persona ya tiene cuenta vinculada, elige otra». El diálogo sigue abierto.

## Estados y accesibilidad

- Cargando: tres filas esqueleto en desplegable y pantalla; esqueleto de sugerencias en el diálogo; botón principal con `loading` y modal bloqueado (`busy`).
- Error al cargar: «No pudimos cargar tus avisos» con botón «Reintentar».
- Los avisos no leídos se distinguen por punto morado, fondo suave y texto en negritas (no solo color).
- La lista usa `<ul>`. El diálogo reutiliza `components/molecules/Modal.tsx` (pila de `Escape`, bloqueo `busy`, bloqueo de scroll del `body`).

## Checklist

- [x] Cabecera móvil con campana en `AppShell` + campana con badge en sidebar escritorio.
- [x] Desplegable (escritorio) y navegación directa a `/avisos` (móvil).
- [x] `/avisos` con filtros en URL (`?filtro=`), conteos, grupos por fecha y cursor.
- [x] Marcar uno y todos como leídos con actualización inmediata.
- [x] Diálogo «Aceptar solicitud» (existente, nueva y `already_linked`) reutilizable desde Avisos y desde Buscar en Dandays.
- [x] Rechazar con confirmación breve.
- [x] Estados vacíos, carga y error.
