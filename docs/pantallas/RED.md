# Pantalla · Vista de red de personas

Guía para `features/persons/`. Antes de tocar código, lee:
- `docs/FRONTEND.md`: reglas, reducers en `*.reducer.ts` y catálogo de componentes.
- `docs/contratos/RED.md`: endpoint, regla de conexiones y límites.
- `docs/pantallas/PERSONAS.md`: la página `/personas`, filtros y cuadrícula.
- El lienzo Design (https://claude.ai/artifact/XnWLsiA3RgE2ngLdHZhCyh), tablero `People-Graph` ("Personas · vista de red").

Estado: **implementado en escritorio** (`frontend/src/features/persons/components/PersonsNetworkView.tsx`). En celular (`< md`) muestra un aviso claro de que por ahora la vista de red solo está disponible en computadora, con botón para volver a la cuadrícula, hasta diseñar el tablero `M-Personas-Red`.

## Ruta y URL

| URL | Pantalla |
|---|---|
| `/personas?vista=red` | Vista de red |
| `/personas?vista=red&tag=<tagId>` | Red filtrada por etiqueta (mismo parámetro que la cuadrícula) |
| `/personas?vista=red&persona=<personId>` | Red con una persona seleccionada |

- Es la misma página que la cuadrícula; la vista se lee de `searchParams`.
- Seleccionar a alguien actualiza `persona` con `router.replace` (no llena el historial).
- Si `persona` no está en los nodos (se borró o la quita el filtro), se ignora.
- Agrega `routes.personsNetwork(tagId?, personId?)` a `lib/routes.ts`.

## Escritorio · `People-Graph`

### Encabezado

- "Personas" con el subtítulo "Tu red: tú al centro, tu gente alrededor y cómo se conectan entre ellos."
- A la derecha: selector **Cuadrícula / Red** (`SegmentedControl`) y el botón "Agregar persona".
- Debajo: chips de **Etiquetas** ("Todas", "familia 8", …), los mismos de la cuadrícula. Al cambiar de etiqueta se conserva `vista=red` y se quita `persona`.
- En la vista de red no hay buscador ni orden: solo etiquetas.

### Lienzo de la red (tarjeta grande a la izquierda)

- **Tú al centro:** avatar grande (96 px) en color de marca y la palabra "Tú".
- **Tus personas en círculo** alrededor, en el orden en que llegan (`nodes`, ya ordenados por nombre). Cada una: avatar de 64 px, nombre y parentesco debajo.
  - **Vinculada:** palomita verde en el avatar y línea **continua** gris hasta ti.
  - **Sin cuenta:** borde **punteado** en el avatar y línea **punteada** hasta ti.
  - Mascotas usan su ícono de huella, como en la cuadrícula.
- **Conexiones entre ellos** (`edges`): curvas moradas entre las dos personas, por fuera del círculo.
- **Leyenda** abajo a la izquierda: "Tu relación, con cuenta", "Sin cuenta", "Conectados entre ellos".

**Selección** (al tocar o hacer clic en una persona):
- Su avatar lleva un anillo morado y su línea contigo se vuelve morada y más gruesa.
- Sus conexiones se resaltan (morado fuerte); las demás se atenúan.
- Las personas que **no** están conectadas con ella bajan a `opacity: .45`.
- Tocar el fondo o `Escape` quita la selección.

**Dibujo:**
- SVG propio, sin librería de grafos (no agregar dependencias).
- Las líneas van en un `<svg aria-hidden>`; los avatares son enlaces/botones HTML encima, posicionados con las mismas coordenadas.
- Posición en círculo calculada con una función pura (`network-layout.ts`) que recibe el número de nodos y el tamaño, y regresa `{x, y}` por índice. Con pruebas.
- Con más de 24 personas, dos anillos (los vinculados por dentro). El cálculo vive en la misma función.
- El lienzo escala para caber en su tarjeta (`viewBox`), sin scroll.

### Panel derecho

Con alguien seleccionado:
- Avatar, nombre y "Hermano · @diegomtz" (sin `@usuario` si no tiene cuenta).
- "Conectado con {n} de tus personas" y la lista con avatar y nombre. Cada renglón selecciona a esa persona.
- Si no tiene conexiones: "No está conectado con nadie más de tu lista." Si no tiene cuenta: "No tiene cuenta en Dandays, así que no vemos sus conexiones."
- Botón "Ver perfil de {nombre}" → `/personas/[personId]`.

Sin selección: "Toca a alguien para ver con quién de tu gente está conectado."

Siempre debajo: "Solo ves conexiones entre personas que ya están en tu lista. Nunca aparece gente que tú no tengas."

## Celular

No hay tablero de celular todavía. Propuesta mientras se diseña:
- El selector Cuadrícula / Red está igual. La red ocupa el ancho y se puede **acercar con dos dedos y arrastrar** (transform CSS en el contenedor, sin librería).
- El panel derecho se vuelve una **hoja inferior** al seleccionar a alguien.
- Diseñar `M-Personas-Red` en el lienzo antes de implementar.

## Estados

| Estado | Qué se ve |
|---|---|
| Cargando | Círculo esqueleto: un avatar al centro y 8 alrededor, sin líneas. |
| Sin personas | El mismo `StatusPanel` que la cuadrícula vacía, con "Agregar persona". |
| Sin personas con la etiqueta | El mismo mensaje que la cuadrícula, con "Quitar filtros". |
| Sin conexiones entre ellos | La red solo con tus líneas. No es un error ni lleva mensaje. |
| Más de 150 (`truncated`) | `InlineAlert` arriba del lienzo: "Tienes muchas personas para verlas todas aquí. Elige una etiqueta para ver una parte de tu red." |
| Error | "No pudimos cargar tu red", "Revisa tu conexión e inténtalo otra vez." y "Reintentar". |

## Privacidad

- Las conexiones solo existen si las dos personas se tienen vinculadas entre sí y las dos tienen activo "Mostrar tus vínculos en la red" (`docs/pantallas/PRIVACIDAD.md`).
- Si alguien lo desactiva, sus curvas moradas desaparecen en la red de los demás; su línea contigo se queda.
- La pantalla no explica por qué falta una conexión (no revela el ajuste de otra persona).

## Textos (`features/persons/copy.ts`, sección `network`)

- Cambiar `networkSoon` por `networkView: 'Red'` cuando esté lista.
- "Tu red: tú al centro, tu gente alrededor y cómo se conectan entre ellos.", "Tú".
- Leyenda: "Tu relación, con cuenta", "Sin cuenta", "Conectados entre ellos".
- Panel: "Conectado con {n} de tus personas" (singular: "Conectado con 1 de tus personas"), "Ver perfil de {nombre}", los textos vacíos de arriba y la nota de privacidad.
- Estados: los de la tabla.

## Accesibilidad

- La red es una figura con `aria-label="Red de personas"`; las líneas son decorativas (`aria-hidden`).
- Cada persona es un botón con nombre accesible "Diego, Hermano, vinculado" / "Lupita, Abuela, sin cuenta" y `aria-pressed` cuando está seleccionada.
- El orden de tabulación sigue el círculo (orden de `nodes`).
- **Alternativa sin gráfico:** el panel derecho es la forma accesible de ver las conexiones; al seleccionar, se anuncia "Diego, conectado con 3 de tus personas" con `role="status"`.
- La diferencia vinculada / sin cuenta no depende solo del estilo de línea: va en el nombre accesible y en la palomita.
- Respetar `prefers-reduced-motion` en las transiciones de selección y zoom.

## Checklist

- [x] Server Component lee `GET /persons/graph` con la etiqueta de la URL; la interacción vive en un componente cliente.
- [x] `network-layout.ts` con pruebas (1, 2, 10, 24, 25 y 150 nodos).
- [x] Selección en la URL; se ignora una `persona` que no esté en los nodos.
- [x] Panel con conexiones, vacíos y enlace al perfil.
- [x] Estados: cargando, vacío, sin etiqueta, `truncated` y error (en celular muestra aviso solo-escritorio con botón a cuadrícula).
- [x] Sin dependencias nuevas.
- [ ] Diseñar `M-Personas-Red` antes de habilitar la vista interactiva en celular.
