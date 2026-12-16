# Pantalla · Membresía y facturación

Guía para `features/membership/`. Antes de tocar código, lee:
- `docs/FRONTEND.md`: reglas, reducers en `*.reducer.ts` y catálogo de componentes.
- `docs/contratos/MEMBRESIA.md`: datos, endpoints, fases y errores.
- El lienzo Design (https://claude.ai/artifact/XnWLsiA3RgE2ngLdHZhCyh), sección "Dandays nuevo · Membresía (plan, espacio y familia)":
  - `Membresia` ("Membresía · Familiar · quien administra") y `M-Membresia` ("Membresía · celular");
  - `Membresia-Gratis` ("Membresía · plan Gratis");
  - `Membresia-Planes` y `M-Membresia-Planes` ("Membresía · elige tu plan");
  - `Membresia-Familia` ("Membresía · invitar, quitar y unirse");
  - `Membresia-Complementos` ("Membresía · espacio extra (complementos)");
  - `Membresia-Estados` ("Membresía · estados").

Los tableros viejos de membresía (Mi membresía, Tu familia, Complementos, Pagos…) quedan solo como referencia: traían voz, lugares extra y otros cobros que no existen.

Estado: **Fase 1 y Fase 2 (Stripe) implementadas en `features/membership/` y en las rutas `/cuenta/membresia` y `/cuenta/membresia/planes`** (con selector Mensual/Anual dinámico según los precios activos en `prices` — si solo hay precios mensuales activos, el selector se oculta solo y aparece automáticamente al activar precios anuales).

## Rutas

| URL | Pantalla |
|---|---|
| `/cuenta/membresia` | Membresía (`routes.accountBilling`, ya existe) |
| `/cuenta/membresia/planes` | Elige tu plan. Agregar `routes.accountPlans`. |
| `/cuenta/membresia?pago=listo\|cancelado` | Regreso de Stripe Checkout (Fase 2) |
| `/cuenta/membresia?espacio=confirmar` | Regreso de Stripe al confirmar 3D Secure (Fase 2) |

- Se entra desde el menú de cuenta y desde los avisos de espacio («Ver planes», «Agregar espacio»).
- En celular, el encabezado es "‹ Membresía".
- Las invitaciones recibidas no tienen ruta propia: se responden desde el aviso o desde `/cuenta/membresia`.

## Quién ve qué

| Bloque | Quien administra (`role: owner`) | Integrante (`role: member`) |
|---|---|---|
| Tu plan | Con «Cambiar de plan» | Con «Ana Ruiz administra y paga este plan» y «Salir del plan» |
| Espacio y desglose | Sí | Sí |
| Espacio extra | Lista y acciones | Solo lista (sin botones) |
| Tu familia | Lista, invitar, quitar, invitaciones pendientes y cancelarlas | Solo la lista de integrantes |
| Invitación recibida | — | Cualquiera con una invitación pendiente la ve arriba de todo, aunque esté en Gratis |
| Pagos y facturación | Sí | No se muestra |
| Facturas | Sí | No se muestra |
| Lo que incluye tu plan | Sí | Sí |

En planes de una cuenta (Gratis y Personal) no hay "Tu familia" ni desglose por integrante.

## Escritorio · `Membresia` (Familiar, quien administra)

- **Título:** "Membresía". **Subtítulo:** "Tu plan, tu espacio y quién lo comparte contigo."
- Dos columnas (1.55fr / 1fr).
- **Izquierda**, en este orden:
  - **Tu plan:** tarjeta morada con "TU PLAN", la píldora de estado, el nombre ("Familiar") y la línea de límites.
    - Línea de límites: "100 GB compartidos · hasta 4 cuentas".
    - Línea de fecha: "Se renueva el 12 de enero de 2027".
    - Botón "Cambiar de plan" → `/cuenta/membresia/planes`.
  - **Espacio compartido:**
    - Cifra grande "61,9 GB" con "de 150 GB · te quedan 88,1 GB".
    - Barra apilada con un color por integrante.
    - Caja de suma: "**100 GB** de tu plan Familiar + **50 GB** extra = **150 GB**". Solo si hay espacio extra.
    - Lista por integrante: color, avatar, nombre ("(tú)") y GB.
    - Nota: "Cuenta lo que cada quien sube a sus recuerdos. Las fotos de perfil no cuentan. Cada quien solo ve cuánto usan los demás, nunca sus recuerdos."
  - **Tu familia:**
    - Botón "Invitar".
    - Texto: "Cada quien tiene su propia cuenta y sus recuerdos privados. Comparten el espacio."
    - Lugares: "3 de 4 lugares" con su barra.
    - Filas:
      - Tú, con "Administras y pagas".
      - Cada integrante con "@usuario · desde el 3 de febrero de 2026" y "Quitar".
      - Invitaciones pendientes (ver `Membresia-Familia`).
      - Un **Lugar libre** con "Invitar" por cada lugar sin usar.
- **Derecha**, en este orden:
  - **Pagos y facturación** (Vía Stripe):
    - Total "$1,380 MXN al año".
    - "Próximo cobro: 12 de enero de 2027 · un solo cobro con todo".
    - Desglose: "Plan Familiar $990", "+50 GB de espacio $390".
    - Tarjeta "Visa •••• 4242 · Vence 08/28".
    - Botón "Administrar pagos y facturas ↗" → `POST /billing/portal`.
    - Nota: "Cambiar tarjeta, descargar facturas o cancelar se hace en la página segura de Stripe, nuestro procesador de pagos."
  - **Espacio extra:**
    - Botón "Agregar espacio".
    - Texto: "Suma espacio a tu plan sin cambiarlo. Se cobra junto con tu plan, en el mismo ciclo."
    - Una fila por bloque: "+50 GB de espacio", "Desde el 12 de marzo de 2026", precio y "Quitar". Si `quantity > 1`: "+50 GB × 2".
  - **Facturas** (Vía Stripe):
    - Últimas 3, cada una con concepto, fecha y tarjeta, monto, estado ("Pagada", "Pendiente", "Fallida") y botón de descarga (`pdfUrl`).
    - Enlace "Ver todas en Stripe ↗" → portal.
  - **Lo que incluye tu plan:**
    - Filas armadas con los límites del plan más el espacio extra: "150 GB de espacio · 100 GB del plan + 50 GB extra, compartidos", "Hasta 4 cuentas" y "Recuerdos privados".
    - Enlace "Comparar planes".
    - **Un límite nuevo en la base es una fila más aquí**, con su texto en `copy.ts` y su formato.

## Celular · `M-Membresia`

- Una columna, en este orden: Tu plan, Espacio compartido, Espacio extra, Tu familia, Pagos y facturación y Facturas.
- Botones a todo lo ancho: "Cambiar de plan" y "Agregar espacio".
- "Quitar" se vuelve un menú "⋯" por fila (integrantes y espacio extra).
- Los diálogos se abren como hoja inferior.

## Plan Gratis · `Membresia-Gratis`

- **Tu plan:** "Gratis", "1 GB · 1 cuenta", "Sin costo y sin fecha de vencimiento" y "Ver planes".
- **Espacio:** "0,72 GB de 1 GB · te quedan 0,28 GB", con una barra simple (sin desglose).
- **Pagos y facturación:** "Aún no tienes pagos. Cuando elijas un plan, aquí verás cuánto pagas y cuándo es tu próximo cobro."
- **¿Necesitas más espacio?:** tarjeta lila con "Con Personal tienes 20 GB para ti. Con Familiar, 100 GB para compartir con hasta 3 personas de tu familia, cada quien con su cuenta." y "Ver planes".
- Sin "Espacio extra" ni "Facturas". Si llega a «Agregar espacio» por otro camino (por ejemplo, desde el aviso de subida), aparece el diálogo "Primero elige un plan".
- **Personal:** igual que Familiar sin "Tu familia" ni desglose, con "Espacio" en lugar de "Espacio compartido" y la caja de suma "20 GB de tu plan Personal + 50 GB extra = 70 GB".

## Elige tu plan · `Membresia-Planes`

- "‹ Membresía", título "Elige tu plan" y "Puedes cambiarlo cuando quieras. Tus recuerdos nunca se borran al cambiar de plan."
- Selector **Mensual / Anual · 2 meses gratis** (`role="radiogroup"`). Por defecto, el ciclo del plan actual; en Gratis, Anual.
- Tres tarjetas, armadas con `GET /membership/catalog`:
  - **Gratis:** "$0 para siempre", "1 GB de espacio", "1 cuenta".
  - **Personal:** "20 GB de espacio", "1 cuenta".
  - **Familiar:** "100 GB compartidos", "Hasta 4 cuentas, cada quien con la suya".
  - Las tres agregan "Ramas y recuerdos con fotos, videos y audios" y "Comparte con quien tú elijas".
  - El plan actual lleva borde morado, "Tu plan" y el botón deshabilitado "Tu plan actual".
- **Botones:**
  - Desde Gratis: "Elegir Personal" y "Elegir Familiar" → `POST /billing/checkout`.
  - Entre planes de pago: "Cambiar a …" → `POST /billing/portal` con `flow: 'update_plan'`.
  - "Cambiar a Gratis" → portal con `flow: 'cancel'`.
- **Antes de cambiar:**
  - "¿Qué pasa si bajo de plan?"
  - "¿Cuándo se cobra?"
  - "¿Y mi familia?": si deja Familiar, las demás cuentas pasan a Gratis.
- Nota: "Precios de ejemplo. El pago se hace en la página segura de Stripe." (quitar "de ejemplo" con los precios reales).
- **Celular (`M-Membresia-Planes`):** tarjetas apiladas.

## Familia · `Membresia-Familia`

Las invitaciones son **dentro de la app, sin correo**: se invita a una persona ya vinculada y le llega un aviso.

| Estado | Qué se ve |
|---|---|
| Invitar | Diálogo "Invita a alguien de tu familia" (ver abajo). |
| Invitación pendiente (quien administra) | En "Tu familia": fila con avatar, nombre (su apodo para esa persona), píldora "Invitación pendiente", "Invitada hace 2 días" y "Cancelar". Ocupa un lugar. |
| Sin lugares libres | Diálogo "Tu plan ya está completo": "Ya usas tus 4 lugares. Para invitar a alguien más, primero quita a una persona de tu plan o cancela una invitación pendiente." y "Entendido". |
| Invitación recibida · en Avisos | Fila: "**Ana Ruiz** te invitó a su plan Familiar. Compartirían 100 GB y cada quien conserva su cuenta.", con **Aceptar** y **Rechazar** en la misma fila (también en el desplegable de la campana). Si ya no está pendiente, la fila queda sin botones con "Ya no está disponible", o "Aceptaste" / "Rechazaste". |
| Invitación recibida · en su Membresía | Arriba de todo en `/cuenta/membresia` de la persona invitada (`receivedInvitations`): tarjeta lila "INVITACIÓN · Ana Ruiz te invitó a su plan Familiar", la lista de abajo y **Rechazar** / **Aceptar**. |
| Invitación recibida, bloqueada por plan actual | Si `blockedReason === 'paid_plan'` (`409 HAS_PAID_PLAN`): «Primero cancela tu plan actual / Así no pagas dos veces…» con «Rechazar» / «Administrar pagos ↗». Si `blockedReason === 'other_family_plan'` (`409 ALREADY_IN_ANOTHER_FAMILY`): «Primero sal de tu plan Familiar actual» con «Rechazar» y opción de salir primero desde su tarjeta de plan. |
| Quitar | Diálogo "¿Quitar a Diego Ruiz de tu plan?" (ver abajo). |
| Salir (integrante) | Diálogo "¿Salir del plan Familiar de Ana?", con la misma lista en segunda persona. Botones "Mejor no" / "Salir del plan" (rojo). |
| Avisos del plan | Ver la tabla de avisos abajo. |
| Toasts | "Invitamos a {nombre} a tu plan", "Ya estás en el plan Familiar de {nombre}", "{nombre} ya no está en tu plan", "Cancelamos la invitación" y "Rechazaste la invitación". |

**Diálogo de invitar** (`GET /membership/invitable-persons`):
- Buscador "Buscar entre tus personas" (filtra en el cliente).
- Lista de personas vinculadas, cada una con avatar, nombre visible y "Parentesco · @usuario":
  - disponibles, como radio;
  - "Ya está en tu plan" (`in_plan`) y "Tiene invitación" (`invited`), atenuadas y sin poder elegirse.
- Lista:
  - "Usará su propia cuenta y sus recuerdos seguirán siendo privados."
  - "Usará los 100 GB que comparten."
  - "Ocupa 1 de tus 4 lugares mientras la invitación esté pendiente."
- Caja **¿No aparece?**: "Solo puedes invitar a personas con cuenta en Dandays y vinculadas contigo." con el enlace "Invitarla desde Personas" → `/personas`. Si no tiene ninguna persona vinculada, la lista se reemplaza por este mensaje y el enlace como botón.
- Nota: "Le llega un aviso en Dandays para aceptar o rechazar."
- Botones "Cancelar" / "Invitar a {nombre}" (deshabilitado hasta elegir).
- Abrirlo sin lugares muestra "Tu plan ya está completo" en su lugar.
- Errores: `PERSON_NOT_LINKED`, `ALREADY_IN_PLAN` y `FAMILY_INVITATION_PENDING` se muestran como `InlineAlert` en el diálogo y se vuelve a pedir la lista.

**Diálogo de quitar:**
- Lista:
  - "Conserva su cuenta y todos sus recuerdos."
  - "Pasa al plan Gratis, con 1 GB."
  - Si usa más: "Usa 18,6 GB: no podrá subir más hasta liberar espacio o tener un plan."
- Nota: "Le avisamos que ya no está en tu plan. Su lugar queda libre."
- Botones "Mejor no" / "Quitar de mi plan" (rojo).

**Invitación recibida** (en Avisos y en Membresía):
- Lista:
  - "Sigues con tu cuenta y tus recuerdos privados."
  - "Tendrás espacio de los 100 GB que comparten."
  - "Ana paga el plan. Tú no pagas nada."
- **Aceptar:** `POST /membership/invitations/:id/accept`. Si estaba en Gratis, entra al plan sin más pasos y ve el toast "Ya estás en el plan Familiar de Ana"; su Membresía ya muestra el plan Familiar.
- **Rechazar:** `POST /membership/invitations/:id/decline`, sin confirmación y en silencio (quien invitó no recibe aviso).
- Si ya no está disponible (`FAMILY_INVITATION_NOT_PENDING`): "Esta invitación ya no está disponible." y la fila o tarjeta desaparece al recargar.

**Avisos del plan** (en `/avisos` y en la campana):

| Aviso | Para | Texto | Al tocarlo |
|---|---|---|---|
| `family_invitation_received` | la persona invitada | "**Ana Ruiz** te invitó a su plan Familiar. Compartirían 100 GB y cada quien conserva su cuenta." + Aceptar / Rechazar | Botones en la fila; la fila abre `/cuenta/membresia`. |
| `family_invitation_accepted` | quien administra | "**Pau Ruiz** aceptó tu invitación y ya está en tu plan Familiar." | `/cuenta/membresia` |
| `family_member_left` | quien administra | "**Diego Ruiz** salió de tu plan Familiar. Su lugar quedó libre." | `/cuenta/membresia` |
| `family_member_removed` | quien fue quitado | "**Ana Ruiz** te quitó de su plan Familiar. Pasaste al plan Gratis; tus recuerdos siguen aquí." | `/cuenta/membresia` |
| `subscription_payment_failed` (Fase 2) | quien administra | Ícono de alerta del sistema (sin «Alguien»): "**No pudimos cobrar tu plan Familiar.** Actualiza tu tarjeta para no perderlo." | `/cuenta/membresia` |

- Rechazar y cancelar una invitación **no** generan aviso.
- «Casi lleno» y «sin espacio» no son avisos: se ven en vivo en Membresía y al subir.
- Los textos van en `features/notifications/copy.ts`, como los demás avisos; `notificationDestination` lleva `membership` y `billing` a `routes.accountBilling`.

## Espacio extra · `Membresia-Complementos`

**Agregar espacio** (diálogo, quien administra, plan de pago):
- Opciones del catálogo activo como radios: "+20 GB", "+50 GB" y "+100 GB", con el precio del ciclo actual y, en chico, el del otro ciclo.
- Línea: "Tu espacio pasa de **150 GB** a **200 GB**, compartidos con tu familia." (En Personal, sin "compartidos…".)
- **Caja de cobro** (`POST /membership/addons/preview`, se pide al cambiar de opción):
  - "**Hoy pagas** por los 27 días que quedan hasta el 12 de enero de 2027 → **$29**".
  - "A partir de tu próximo cobro, el 12 de enero de 2027 → **$1,770 al año**", desglosado: "Familiar $990 + 50 GB $390 + 50 GB $390".
  - Mientras carga, la caja muestra un esqueleto y "Pagar" se deshabilita.
- "Se cobra a tu Visa •••• 4242", con la etiqueta "Vía Stripe".
- Botones "Cancelar" / "Pagar $29 y agregar". El monto del botón es el del preview.

**Después de "Pagar":**

| Resultado | Qué se ve |
|---|---|
| Procesando | "Agregando tu espacio…" / "Estamos confirmando el pago con tu banco." |
| Listo | Toast "Agregamos 50 GB a su espacio" (en Personal: "a tu espacio"); la pantalla se recarga con el nuevo total. |
| El banco pide confirmar (3D Secure) | Aviso amarillo "Tu banco pide confirmar el pago / Te llevamos a la página segura de Stripe para terminar. No se agrega el espacio hasta que se confirme." y "Confirmar pago ↗" (`requires_action`). |
| Rechazado | Aviso rojo "No pudimos cobrar el espacio extra / Tu tarjeta rechazó el pago. No se agregó nada ni se cobró. Prueba con otra tarjeta." y "Administrar pagos ↗" (`PAYMENT_FAILED`). |

**Quitar espacio extra:**
- Diálogo "¿Quitar +50 GB de espacio?":
  - "Lo conservas hasta el 12 de enero de 2027, que ya pagaste."
  - "Después tu espacio será de 100 GB."
  - Si el uso supera el nuevo total: "Hoy usan 121 GB: al quitarlo no se borra nada, pero no podrán subir más hasta liberar espacio o agregar más."
  - "Tu próximo cobro baja a $990 MXN."
  - Botones "Mejor no" / "Quitar al terminar el periodo" (rojo).
- **Programado para quitarse:** la fila muestra la píldora "Se quita", "Se quita el 12 de enero de 2027" y el botón "Mantener".

**Plan Gratis, al tocar "Agregar espacio":** diálogo "Primero elige un plan" con "El espacio extra se suma a un plan de pago. Con Personal tienes 20 GB y con Familiar 100 GB compartidos; después puedes agregar más cuando lo necesites." y los botones "Ahora no" / "Ver planes".

**Espacio excedido** (al terminar el espacio extra o al bajar de plan):
- La tarjeta de espacio muestra el aviso rojo "Su espacio está lleno / Usan 121 GB y su plan incluye 100 GB desde que terminó el espacio extra. Nada se borró: liberen espacio o agreguen más para volver a subir." y "Agregar espacio" (o "Ver planes" en Gratis).
- Cifra: "121,0 GB de 100 GB · 21 GB de más". La barra se llena completa en rojo; el desglose sigue a escala del uso.

## Estados · `Membresia-Estados`

| Estado | Qué se ve |
|---|---|
| Cargando | Esqueleto por tarjeta. Normalmente no se ve: la página lee `GET /membership` en el servidor. |
| Error al cargar | `StatusPanel`: "No pudimos cargar tu membresía", "Revisa tu conexión e inténtalo otra vez." y "Reintentar". |
| Casi lleno (90 % o más) | Aviso amarillo "Te queda poco espacio / Usas el 92 % de tus 20 GB. Libera espacio o mejora tu plan para seguir subiendo." y "Ver planes" (o "Agregar espacio" en planes de pago); la barra en ámbar. |
| Sin espacio | Aviso rojo "Ya no puedes subir más / Usas 3,4 GB y tu plan incluye 1 GB. Tus recuerdos están a salvo; libera espacio o elige un plan para volver a subir."; la barra en rojo. |
| Cobro fallido (`past_due`) | En Pagos: aviso rojo "No pudimos cobrar tu plan / Actualiza tu tarjeta antes del {fecha} para no perder tu plan Familiar." El espacio y el plan siguen activos. |
| Plan cancelado | Píldora "Se cancela", "Termina el 12 de enero de 2027. Después pasas a Gratis." y "Reactivar plan ↗" (portal). |
| Integrante | Tarjeta del plan con "Ana Ruiz administra y paga este plan", "Usas 18,6 GB de los 100 GB compartidos" y "Salir del plan". |
| Regreso de Stripe · procesando | "Estamos confirmando tu pago… / Esto tarda unos segundos. No cierres esta página." Se vuelve a pedir `GET /membership` cada 2 s, hasta 15 s, mientras el plan no cambie. **La URL de regreso nunca activa nada**: solo el webhook firmado de Stripe cambia la base; esta vista solo espera y refleja lo que ya está en la base. Si pasan 15 s sin cambio: "Tu pago se está procesando. Te avisamos aquí en cuanto se confirme." |
| Regreso de Stripe · listo | Toast "¡Listo! Ya tienes el plan Familiar". |
| Regreso de Stripe · cancelado | Aviso lila "No se hizo ningún cobro / Saliste del pago antes de terminar. Tu plan sigue igual." y "Ver planes". |
| Subida bloqueada en un recuerdo | En `MediaUploadPanel`, al recibir `PLAN_LIMIT_REACHED`: "Ya no tienes espacio" con el resumen de uso y enlace «Ver mi membresía» → `/cuenta/membresia` (donde ve si administra o si pertenece al plan de alguien más) y «Ver planes» → `/cuenta/membresia/planes`. |

## Fases

**Fase 1 · desde la base (sin Stripe):**
- Completo: Tu plan (sin fechas: "Sin fecha de vencimiento"), espacio con bolsa y desglose, espacio extra (lista), Tu familia (invitar, cancelar, aceptar, rechazar, quitar y salir) con sus avisos, Lo que incluye y el comparador con precios de la base.
- "Agregar espacio", "Elegir…" y "Cambiar a…" se muestran deshabilitados con la píldora "Próximamente".
- La tarjeta **Pagos y facturación** muestra "Los pagos llegan pronto. Por ahora tu plan lo asigna el equipo de Dandays." La tarjeta **Facturas** no se muestra.
- La pantalla decide con `billing === null` y con la respuesta `503 BILLING_UNAVAILABLE`, no con una bandera aparte.

**Fase 2 · con Stripe:** se conectan los botones y aparecen las partes marcadas "Vía Stripe" en el lienzo: monto y desglose, tarjeta, portal, facturas, Checkout, agregar y quitar espacio, 3D Secure y regreso de Stripe. Sin cambios de diseño.

## Textos (`features/membership/copy.ts`)

- Todos los textos citados arriba, agrupados por tarjeta, diálogo y estado.
- **Tamaños:** reutilizar `formatStorageBytes` de `lib/format-bytes.ts`, ajustándolo si hace falta para que se vea así:
  - en GB con una decimal y coma ("61,9 GB");
  - por debajo de 1 GB, con dos decimales ("0,72 GB").
- **Dinero:** `formatMoney(cents, currency)` con `Intl.NumberFormat('es-MX')`, sin decimales cuando son cero ("$990").
- **Fechas:** largas en `es-MX` con la zona horaria de la cookie (`dandays_tz`): "12 de enero de 2027".
- **Límites:** un mapa `LIMIT_COPY` por `limit_key` (`storage_bytes`, `accounts`) para "Lo que incluye" y el comparador. Un límite nuevo agrega una entrada aquí (paso 6 de la receta en la skill `base-de-datos`).

## Accesibilidad

- Cada tarjeta es una `section` con su `h2`.
- La barra de espacio tiene `role="meter"` con `aria-valuenow`, `aria-valuemax` y `aria-valuetext` ("61,9 GB de 150 GB").
- La barra apilada es decorativa: el desglose accesible es la lista.
- Los colores del desglose no son la única pista: cada fila lleva nombre y GB.
- Las píldoras de estado ("Activa", "Se cancela", "Invitación pendiente", "Se quita") son texto.
- Los enlaces que salen a Stripe dicen que abren otra página (ícono ↗ con `aria-label` "… (abre Stripe)").
- El cambio de monto en "Agregar espacio" se anuncia con `aria-live="polite"`.
- Los avisos de error usan `role="alert"`; procesando y toasts, `role="status"`.

## Checklist

- [ ] La página es Server Component: lee `GET /membership` y pasa el objeto a los componentes cliente (diálogos, selector de ciclo).
- [ ] Bloques según `role` y según el plan (con o sin familia y espacio extra).
- [ ] `formatStorageBytes` (ajustado), `formatMoney` y `LIMIT_COPY` con pruebas.
- [ ] Desglose sin datos de contenido; colores estables por integrante (`avatarToneFor`).
- [ ] Diálogos de familia con `useFormAction` y manejo de cada error del contrato; selector de personas con estados `available` / `in_plan` / `invited`.
- [ ] Avisos `family_*` y `subscription_payment_failed` en `NotificationRow` y `notificationDestination`, con Aceptar/Rechazar en la fila de la invitación.
- [ ] Tarjeta de invitación recibida en `/cuenta/membresia`, también en Gratis.
- [ ] Fase 1 con las acciones de Stripe en "Próximamente" y la tarjeta de pagos vacía.
- [ ] Fase 2: preview antes de pagar, el monto del botón es el del preview, `requires_action` y regreso de Stripe con reintentos.
- [ ] `MediaUploadPanel` con los textos de espacio lleno para quien administra y para integrantes.

## Supuestos y decisiones por confirmar

1. **Precios:** los del diseño son de ejemplo (Personal $490/año o $49/mes, Familiar $990/$99, +20/+50/+100 GB a $190/$390/$690 al año o $19/$39/$69 al mes). Hay que confirmar moneda (MXN) y montos. No van en la migración.
2. **Una sola suscripción de Stripe** por plan, con los complementos como items: mismo ciclo y un solo cobro. Al cambiar de ciclo (mensual ↔ anual) cambian también los complementos.
3. **Quitar espacio extra al final del periodo** se programa en Stripe con *Subscription Schedules* (o un cambio programado equivalente). Stripe no lo hace solo con un item: falta validarlo al integrar.
4. **Webhook fuera de `defineRoute`:** necesita el cuerpo crudo para validar la firma. Es la única excepción a "todo endpoint se declara con `defineRoute`" y hay que documentarla en `ARQUITECTURA.md`.
5. **`past_due` sigue dando acceso** mientras Stripe reintenta el cobro. Hoy `PrismaEntitlementsProvider` solo acepta `active`; hay que cambiarlo junto con la migración.
6. **Lugares:** las invitaciones pendientes apartan lugar (`used + pending <= max`) y **no vencen**, como las solicitudes de vínculo; quien administra las cancela si quiere el lugar.
7. **Solo personas vinculadas:** para invitar a alguien sin cuenta, primero se le invita a Dandays y se vincula desde Personas. No hay atajo que haga las dos cosas a la vez.
8. **Quien ya paga un plan** no puede aceptar hasta cancelar el suyo (`HAS_PAID_PLAN`); la invitación sigue pendiente mientras tanto. Si cancela al final del periodo, sigue con plan de pago hasta esa fecha: debe esperar a que termine o cancelarlo de inmediato en el portal (por definir cuál ofrecer).
9. **Integrante de otro Familiar:** si ya está en un plan Familiar ajeno, primero sale de ese (`ALREADY_IN_PLAN`).
10. **Quien administra no puede "salir":** para dejar el plan lo cancela; las demás cuentas vuelven a Gratis al final del periodo.
11. **Integrantes:** ven la lista de la familia y el desglose de espacio, pero no los pagos ni las facturas.
12. **Fase 1:** el espacio extra se asigna a mano en la base, sin cobro, igual que hoy los planes.
13. **El plan Familiar se baja o cancela:** al cerrar el periodo, todas las demás cuentas vuelven a Gratis con su espacio excedido si aplica. Nada se borra.
