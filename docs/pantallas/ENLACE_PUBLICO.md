# Pantallas · Enlace público y QR de un recuerdo

Guía para la sección «Enlace público y QR» del diálogo Compartir y para la página pública `/r/[token]`. Antes de tocar código, lee:
- `docs/FRONTEND.md`: reglas, reducers en `*.reducer.ts` y catálogo de componentes.
- `docs/contratos/ENLACE_PUBLICO.md`: endpoints, respuestas, permisos y errores.
- `docs/pantallas/RECUERDOS.md` sección 8: el diálogo Compartir que se extiende.
- El lienzo Design, sección "Dandays nuevo · Enlace público y QR de un recuerdo" (https://claude.ai/artifact/XnWLsiA3RgE2ngLdHZhCyh). Cada parte de este documento nombra su tablero.

Estado: **Implementado.**

## Rutas y ubicación

| Ruta | Pantalla | Tablero |
|---|---|---|
| `/recuerdos/[memoryId]` → Compartir o Privacidad | Sección «Enlace público y QR» dentro del diálogo | `Enlace-Compartir`, `M-Enlace-Compartir`, `Enlace-Dialogos` |
| `/r/[token]` | Recuerdo público, sin barra lateral ni sesión | `Publico-Recuerdo`, `M-Publico-Recuerdo` |
| `/r/[token]` (estados) | Cargando, no disponible, sin fotos, error | `Publico-Estados`, `M-Publico-Estados` |

**Estructura sugerida:**
- La sección del diálogo vive en `features/memories/components/share/PublicLinkSection.tsx`, con su reducer en `hooks/publicLink.reducer.ts` y sus Server Actions en `features/memories/actions.ts`.
- La página pública va en una feature nueva, `features/public-memory/`, con `queries.ts` y `components/`. No importa nada de `features/memories` (`feature-boundaries`); si necesita la galería o el visor, usa las primitivas neutrales de `components/` (`Lightbox`, `Skeleton`, `StatusPanel`).
- La ruta `app/r/[token]/page.tsx` queda **fuera** del grupo `(app)`, para que no cargue `AppShell` ni los providers de sesión.
- Se agrega `'/r/'` a `publicRoutePrefixes` y la ruta a `lib/routes.ts`.

> **Reemplazado en el rediseño:** el interruptor de esta sección pasa a ser la opción «Público» de Privacidad, y Compartir solo envía el enlace y el QR. Ver `docs/pantallas/RECUERDOS.md` §8.1 y §8.2 y los tableros `Privacidad-Recuerdo` y `Compartir-Recuerdo`. Las secciones 2 a 4 (confirmaciones, impresión y página pública) siguen vigentes.

## 1. Sección «Enlace público y QR» en Compartir · `Enlace-Compartir`

Solo aparece si `memory.viewer.canShare`. Va al final del diálogo, después de las personas y etiquetas, separada por una línea. No existe en el diálogo de una rama.

**Apagado (por defecto):**
- Una tarjeta gris con el ícono de globo, «Enlace público y QR», la frase «Apagado. Solo lo ven las personas de arriba.» y un interruptor (`role="switch"`) apagado.
- Al abrir el diálogo se pide `GET …/public-link`. Mientras carga, el interruptor queda deshabilitado.

**Al encender: confirmar** (`ConfirmDialog` encima del diálogo, en la pila de modales):
- Título: «¿Activar el enlace público?».
- Aviso amarillo: «**Cualquiera con el enlace o el QR podrá ver este recuerdo sin iniciar sesión**, aunque no esté en tu lista de personas. Si lo reenvían, también lo verán».
- Dos columnas:
  - **Se verá:** título, fecha, lugar y emoción; descripción; fotos y videos (también los que se agreguen después); tu nombre («Ana Ruiz»).
  - **No se verá:** las personas etiquetadas y tus apodos; comentarios y me gusta; tus ramas y tus otros recuerdos.
- La nota «Puedes desactivarlo cuando quieras y el enlace dejará de funcionar al instante».
- Botones «Cancelar» y «Activar enlace». Al activar se envía `PUT …/public-link` con `{ accessMode: "view_only" }`. Al cancelar, el interruptor vuelve a quedar apagado.

**Encendido:**
- El borde de la tarjeta se vuelve morado y aparece la píldora verde «Activo». El texto cambia a «Cualquiera con el enlace o el QR puede verlo sin iniciar sesión».
- **QR** de 168 px a la izquierda, generado en el navegador desde `link.url`. A la derecha van «Imprímelo para tu evento o mándalo por WhatsApp. Se abre sin cuenta.» y dos botones:
  - **Descargar imagen:** un PNG del QR con el título del recuerdo debajo, llamado `dandays-<titulo>-qr.png`.
  - **Imprimir:** abre la vista de impresión (sección 3).
- **Campo del enlace**, de solo lectura: candado, `dandays.app/r/k7Qm2x…` recortado con puntos suspensivos y el botón «Copiar enlace». Al copiar aparece el aviso emergente «Enlace copiado».
- **Qué pueden hacer con el enlace** (`role="radiogroup"`):
  - «Solo ver»: seleccionado. «Ven las fotos y la descripción. No pueden comentar ni subir nada».
  - «Ver y subir fotos (eventos)»: deshabilitado (`aria-disabled`), con la píldora «Próximamente» y la nota «Para bodas o cumpleaños: los invitados suben sus fotos desde el QR. Cuando esté disponible pedirá iniciar sesión rápido en Dandays, para evitar spam y saber quién subió cada foto».
- **Pie de la tarjeta:** «Crear enlace nuevo» (enlace morado) a la izquierda y «Desactivar enlace» (enlace rojo) a la derecha. Los dos piden confirmar (sección 2).
- Debajo de la tarjeta: «El enlace se guarda al momento; «Guardar» es solo para las personas de arriba. Desde aquí no se ve quién lo abrió».

**Comportamiento:**
- Activar, desactivar y crear un enlace nuevo se guardan al instante con su propia acción. No se suman a los cambios sin guardar del diálogo ni disparan la pregunta «¿Salir sin guardar?».
- Apagar el interruptor equivale a «Desactivar enlace» y pide la misma confirmación.
- Si falla una acción, el interruptor vuelve a su estado anterior y aparece el aviso emergente «No pudimos actualizar el enlace. Inténtalo de nuevo».
- Con `422 PUBLIC_LINK_MODE_UNAVAILABLE` (no debería pasar desde la interfaz) se muestra el mismo aviso genérico.

**Celular · `M-Enlace-Compartir`:**
- El diálogo es una hoja inferior. Arriba, en lugar de la lista, va un resumen de personas: caritas, «7 personas lo ven en Dandays» y «Ver».
- El QR, de 200 px, va centrado en un recuadro gris con la nota «Escanéalo con la cámara del celular».
- Debajo, el campo con «Copiar enlace» y dos botones:
  - **Compartir:** usa `navigator.share` con la URL. Si el navegador no lo soporta, copia el enlace.
  - **Descargar QR.**
- En celular no hay botón «Imprimir».

## 2. Confirmaciones · `Enlace-Dialogos`

**Desactivar** (botón principal rojo «Desactivar enlace»):
- «¿Desactivar el enlace público?».
- «El enlace y **todos los QR que compartiste o imprimiste dejarán de funcionar al instante**. Quien lo abra verá «Este recuerdo ya no está disponible». Las personas de tu lista lo siguen viendo en Dandays».
- Nota roja: «Si ya lo imprimiste, tendrás que imprimir el QR nuevo».
- Envía `DELETE …/public-link`. La sección vuelve al estado apagado y aparece el aviso emergente «Enlace desactivado».

**Crear enlace nuevo** (botón principal morado):
- «¿Crear un enlace nuevo?».
- «Úsalo si el enlace llegó a quien no debía. El enlace actual y **los QR anteriores dejarán de funcionar al instante** y tendrás un QR distinto».
- La misma nota roja.
- Envía `POST …/public-link/rotate`. Se reemplazan el QR y la URL, y aparece el aviso emergente «Listo, este es tu enlace nuevo».

## 3. Imprimir · `Enlace-Dialogos` (hoja carta)

- Una vista previa de la hoja dentro de un modal, con «Cancelar» e «Imprimir» (`window.print()`). La hoja usa una hoja de estilos `@media print` que oculta todo lo demás.
- Contenido, centrado:
  - «ESCANEA Y MIRA LAS FOTOS» en versalitas moradas;
  - el título en Newsreader;
  - la fecha larga y el lugar;
  - el QR grande, de 220 px en pantalla y unos 9 cm impreso;
  - la URL corta;
  - «Compartido por Ana Ruiz · no necesitas cuenta»;
  - el logo de Dandays abajo.
- Pensada para eventos como bodas o cumpleaños: se imprime y se pone en las mesas.

## 4. Recuerdo público (`/r/[token]`) · `Publico-Recuerdo`, `M-Publico-Recuerdo`

**Encabezado:** fondo blanco con línea inferior, logo de Dandays a la izquierda e «Iniciar sesión» a la derecha (lleva a `/entrar`). No hay barra lateral, menú de cuenta ni campana, aunque haya sesión.

**Contenido**, con un ancho máximo de 1040 px y centrado:
- «**Ana Ruiz** compartió este recuerdo», con un avatar de iniciales. No se usa foto de perfil.
- El título en Newsreader: 52 px en escritorio y 34 px en celular.
- Una fila de datos: fecha corta (📅 14 dic 2025), lugar (📍) y la píldora de emoción («😊 Feliz», con las mismas etiquetas de `features/memories/copy.ts`, copiadas en la feature nueva). Cada dato se oculta si viene vacío.
- La descripción, con un máximo de unos 720 px de ancho y saltos de línea respetados.
- **La galería:**
  - En escritorio son 4 columnas: la primera foto (la portada) ocupa 2×2 y las demás 1×1.
  - En celular son 2 columnas, con la primera a lo ancho.
  - Los videos llevan un botón de reproducir y su duración.
  - Al tocar un archivo se abre `Lightbox` en solo lectura, con flechas y teclado, sin comentarios ni me gusta. La galería usa `?foto=<id>` para que el botón de volver cierre el visor.
- «Mostrar 15 más» trae la siguiente página con `cursor` y se oculta cuando `nextCursor` es `null`.

**Pie discreto:** fondo gris claro con el símbolo de Dandays, «Dandays guarda los recuerdos de tu familia en privado. Tú decides quién ve cada uno.», el botón «Crear tu cuenta gratis» (lleva a `/registro`) y los enlaces «Aviso de privacidad · Términos». En celular, el botón ocupa todo el ancho.

**URLs firmadas que caducan:** las URLs duran 10 minutos. Si una imagen o un video fallan al cargar (`onError`), la página vuelve a pedir la página actual de la galería una sola vez. Si vuelve a fallar, muestra ese archivo con el fondo gris de `Skeleton` y un ícono de imagen.

**Lo que esta pantalla nunca muestra:** personas etiquetadas, apodos, comentarios, me gusta, conteos, la rama ni el «7 lo ven». No hay ningún enlace hacia la app salvo «Iniciar sesión» y «Crear tu cuenta gratis».

**Metadatos** (`generateMetadata`):
- `robots: { index: false, follow: false }`;
- `referrer: 'no-referrer'`;
- `title`: «Un recuerdo compartido contigo · Dandays»;
- Open Graph genérico, sin el título ni la portada (ver Pendientes en el contrato).

## Estados de la interfaz · `Publico-Estados`, `M-Publico-Estados`

| Estado | Cuándo | Qué se ve |
|---|---|---|
| Cargando | Mientras llega la respuesta, en `<Suspense>` | Esqueleto del avatar, el título, los datos y 4 cuadros de galería (2 en celular). No hay spinner de página completa. |
| No disponible | `404`: token desactivado, inexistente o mal formado, o recuerdo borrado | Ícono de ojo tachado, «Este recuerdo ya no está disponible», «Quien lo compartió desactivó el enlace o el enlace no existe. Si te lo mandó alguien de tu familia, pídele uno nuevo.» y «Conocer Dandays» (lleva a `/`). Es la misma pantalla en todos los casos. Responde con estado HTTP 404 (`notFound()` con su propio `not-found.tsx` dentro de `app/r/[token]/`). |
| Sin fotos | `media.total = 0` | Los datos del recuerdo y un recuadro punteado: «Aún no hay fotos en este recuerdo» y «Vuelve más tarde: aparecerán aquí cuando las agreguen». |
| Error | `5xx`, red caída o `429` | Ícono rojo, «No pudimos cargar este recuerdo», «Revisa tu conexión e inténtalo de nuevo.» y «Reintentar». Con `429` se respeta `Retry-After` antes de volver a habilitar el botón. |

## Accesibilidad

- El interruptor usa `role="switch"` con `aria-checked` y el nombre «Enlace público y QR».
- El QR lleva `role="img"` y `aria-label="Código QR del enlace público"`. La URL siempre está visible como texto, así que el QR nunca es la única forma de obtener el enlace.
- «Ver y subir fotos (eventos)» usa `aria-disabled="true"` y su nota se enlaza con `aria-describedby`.
- «Enlace copiado» y los demás avisos emergentes se anuncian con `role="status"`.
- En la galería pública, cada foto tiene un `alt` genérico numerado («Foto 3 de 24»), porque los archivos no tienen descripción y el nombre del archivo puede ser privado.
- La página pública usa `lang="es"` y un solo `h1`, que es el título del recuerdo.

## Copys

Todos los textos van en `copy.ts` de cada feature: `features/memories/copy.ts` para la sección del diálogo y `features/public-memory/copy.ts` para la página pública.

## Checklist de implementación

- [ ] Migración: enum, tabla `memory_public_links`, índice parcial, `CHECK` del token y RLS.
- [ ] Backend:
  - [ ] Módulo `public-links` con los 4 endpoints del dueño.
  - [ ] Ruta pública `GET /public/memories/:token` con sus encabezados.
  - [ ] `PUBLIC_MEDIA_READ_URL_TTL_SECONDS`.
  - [ ] Errores nuevos en `ERROR_CATALOG`.
  - [ ] Pruebas.
  - [ ] `openapi:generate`.
- [ ] Rate limit según la opción que se apruebe.
- [ ] Frontend:
  - [ ] `api:types`.
  - [ ] `PublicLinkSection` con su reducer y sus acciones.
  - [ ] Confirmaciones, descarga, impresión y `navigator.share`.
  - [ ] Feature `public-memory` y la ruta `app/r/[token]` con sus estados.
  - [ ] `'/r/'` en `publicRoutePrefixes`.
- [ ] Aprobar la dependencia del QR.
- [ ] Actualizar `docs/DOMINIO.md` (privacidad: el enlace público es la única excepción a «privado por defecto»), `docs/MODELO_DATOS.md`, el `HANDOFF` y la skill `como-funciona-dandays`.
