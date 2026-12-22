# Pantallas · Relaciones entre personas

Estado: **Diseñado, sin implementar.**

- Diseño: lienzo Design, sección "Dandays nuevo · Relaciones entre personas (perfil de persona)" (https://claude.ai/artifact/XnWLsiA3RgE2ngLdHZhCyh).
- Contrato: `docs/contratos/RELACIONES_PERSONAS.md`.
- Dónde vive: dentro del perfil de persona `/personas/[personId]` (`docs/pantallas/PERSONAS.md` §2). No tiene ruta propia.

| Tablero | Qué muestra |
|---|---|
| `Relaciones-Persona` | Perfil de Paty en escritorio con la tarjeta «Relaciones de Paty · 7» en la columna derecha, debajo de «Datos de Paty». |
| `Relaciones-Vistas` | La tarjeta en vista «Red» (mini-red) y en vista «Lista». |
| `Relaciones-Agregar` | Modal «Agregar relación»: elegir persona, elegir tipo con vista previa de la inversa, y un caso simétrico (amiga). |
| `Relaciones-Estados` | Cargando, vacío, sin otras personas, error, red con «+N», confirmar quitar, relación repetida y aviso al guardar. |
| `M-Relaciones-Persona` | Celular: pestaña «Relaciones · 7» en el perfil, con la vista «Red». |
| `M-Relaciones-Agregar` | Celular: el modal a pantalla completa. |

## 1. Tarjeta «Relaciones de ‹persona›»

- **Escritorio:** en la columna derecha del perfil (la de `PersonDetailsCard`, 320 a 360 px), debajo de «Datos de…».
- **Celular:** pestaña «Relaciones · N», junto a «Recuerdos · N» y «Datos». Ver Pendientes del contrato.
- **Cabecera:**
  - título «Relaciones de Paty» con el conteo «· 7»; si no cabe, el control Lista/Red baja a la siguiente línea, el título no se parte;
  - control segmentado **Lista | Red**; se recuerda la última elección en el navegador;
  - línea fija con candado: «Solo tú lo ves. No se avisa a nadie.».
- **Botón al final:** «+ Agregar relación» (contorno, ancho completo).

### Vista «Lista» (por defecto)

- Agrupada en **Familia** y **Amistades y otros** (amistades y mascotas).
- Cada fila:
  - avatar con iniciales o foto, con el color del grupo (morado familia, verde amistades, ámbar mascotas);
  - nombre, y «· tiene Dandays» si la persona está vinculada;
  - debajo, cómo se ve desde el otro lado: «Paty aparece como «hija»»; en relaciones simétricas: «Se ven como hermanas» / «Se ven como amigas»;
  - a la derecha, la etiqueta de la relación en píldora («Papá», «Esposo», «Mascota»);
  - menú «⋯» con **Editar relación** y **Quitar relación**.
- Tocar el nombre lleva al perfil de esa persona.

### Vista «Red»

- Mini-red en **SVG propio** (sin librería nueva), centrada en la persona del perfil (círculo morado grande).
- Las relacionadas van en círculo alrededor, con su nombre debajo o encima; cada línea lleva una etiqueta en píldora («Papá», «Amiga») y el color de su grupo.
- **Hasta 7 a la vista.** Si hay más, un nodo gris «+N» (línea punteada) que cambia a la vista «Lista».
- Leyenda: Familia, Amistades, Mascotas. Texto: «Toca a alguien para ir a su perfil.».
- Accesible: cada nodo es un enlace con `aria-label` «Armando, papá de Paty»; el SVG tiene `role="img"` y la lista sigue disponible como alternativa.

## 2. Modal «Agregar relación a ‹persona›»

**Paso 1 · «¿A quién relacionas con Paty?»**
- Buscador «Busca en tus personas» y la lista de mi cuenta, sin la persona del perfil.
- Cada fila: avatar, nombre y su parentesco conmigo («Tío · tiene Dandays»).
- Las personas que ya tienen relación con Paty salen **atenuadas**, con «Ya es «abuela» de Paty» y la acción «Editar», que abre la relación existente.
- Nota al pie: «Las personas con las que Paty ya tiene relación se ven atenuadas y se abren para editar.».

**Paso 2 · tipo y vista previa** (el modal cambia a «Agregar relación a Paty»)
- «¿Quién?»: la persona elegida, con «Cambiar» para volver al paso 1.
- «¿Qué es Armando de Paty?»: chips de selección única, agrupados en **Familia**, **Amistades** y **Mascotas**, con las formas femenina y masculina de cada tipo (Mamá, Papá, Hijo, Hija…). Los chips son `role="radio"` dentro de un `radiogroup`.
- **Vista previa en vivo** (bloque lila):
  - «Armando es **papá** de Paty», con los dos avatares;
  - «En el perfil de Armando, Paty aparecerá como [Hijo] [Hija] [Hijo/a]»: chips para elegir la forma inversa; por defecto la neutra.
  - En las simétricas, lo mismo: «Rocío es **amiga** de Paty · Paty aparecerá como [Amigo] [Amiga] [Amigo/a]».
- Pie: candado «Solo tú lo ves. No se avisa a nadie.», **Cancelar** y **Guardar**. Guardar se habilita cuando hay persona y tipo.
- **Editar** usa el mismo modal con el título «Editar relación», la persona fija (sin «Cambiar») y el tipo marcado.

**En celular:** el modal ocupa la pantalla completa; los chips hacen salto de línea y el pie queda fijo abajo.

## 3. Estados

| Estado | Qué se ve |
|---|---|
| Cargando | Cabecera con «· …» y tres filas esqueleto (avatar, dos líneas, píldora). |
| Vacío | Ícono de red, «Aún no hay relaciones de Paty», «Anota quién es quién: su papá, sus hermanos, su mascota… Solo tú lo verás.» y «+ Agregar relación». |
| Sin otras personas | Ícono de personas, «Paty es la única persona de tu lista», «Agrega más personas para poder relacionarlas con Paty.» y el botón principal «+ Agregar persona» (abre `PersonFormModal`). |
| Error | «No pudimos cargar las relaciones», «Revisa tu conexión e inténtalo de nuevo.» y «Reintentar». El resto del perfil sigue funcionando. |
| Con relaciones | Lista o Red, según lo elegido. |
| Más de 7 en Red | Nodo «+N» que abre la Lista. |
| Relación repetida (`PERSON_RELATION_EXISTS`) | Aviso ámbar dentro del modal: «Paty y Armando ya tienen una relación: **papá**. Edítala en lugar de agregar otra.», con enlace para editarla. |
| Quitar | Diálogo «¿Quitar la relación entre Paty y Armando?» · «Dejará de verse en el perfil de los dos. Las personas y sus recuerdos no cambian.» · Cancelar / **Quitar relación** (rojo). |
| Al guardar | Aviso breve: «Listo: Armando es papá de Paty». |
| Error al guardar | El modal no se cierra; mensaje bajo los chips y Guardar se reactiva. |

## 4. Componentes sugeridos

Dentro de `features/persons` (no importa de otras features):
- `PersonRelationsCard` (cabecera, Lista/Red, estados);
- `PersonRelationsList` y `PersonRelationsNetwork` (SVG);
- `PersonRelationDialog` (agregar y editar, pasos 1 y 2);
- `relation-labels.ts`: catálogo de etiquetas por `kind` + forma y grupo de cada tipo.

## Checklist

- [ ] Migración `person_relations` y enums (contrato §3).
- [ ] Endpoints `GET/POST/PATCH/DELETE /persons/:personId/relations` y error `PERSON_RELATION_EXISTS`.
- [ ] Tarjeta en el perfil de escritorio con Lista y Red.
- [ ] Pestaña «Relaciones» en celular.
- [ ] Modal agregar/editar con vista previa de la inversa.
- [ ] Estados: cargando, vacío, sin otras personas, error, repetida, quitar.
