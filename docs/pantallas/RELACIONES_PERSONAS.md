# Pantallas · Relaciones entre personas

Estado: **Implementado.**

- Diseño: lienzo Design, sección "Dandays nuevo · Relaciones entre personas (perfil de persona)" (https://claude.ai/artifact/XnWLsiA3RgE2ngLdHZhCyh).
- Contrato: `docs/contratos/RELACIONES_PERSONAS.md`.
- Dónde vive: dentro del perfil de persona `/personas/[personId]` (`docs/pantallas/PERSONAS.md` §2). No tiene ruta propia.

| Tablero | Qué muestra |
|---|---|
| `Relaciones-Persona` | Perfil de Paty en escritorio con la tarjeta «Relaciones de Paty · 7» (vista Lista) en la columna derecha, y pestañas «Recuerdos con Paty» / «Red de Paty» en la columna principal. |
| `Relaciones-Vistas` | La columna principal en vista «Red» (amplia) y la tarjeta lateral en vista «Lista» (primeras 5 relaciones + «Ver más»). |
| `Relaciones-Agregar` | Modal «Agregar relación»: elegir persona, elegir tipo con vista previa de la inversa, y un caso simétrico (amiga). |
| `Relaciones-Estados` | Cargando, vacío, sin otras personas, error, red con «+N», confirmar quitar, relación repetida y aviso al guardar. |
| `M-Relaciones-Persona` | Celular: pestaña «Relaciones · 7» en el perfil, con control Lista \| Red. |
| `M-Relaciones-Agregar` | Celular: el modal a pantalla completa. |

## 1. Tarjeta lateral «Relaciones de ‹persona›» y pestaña «Red de ‹persona›»

- **Escritorio:**
  - Columna principal (izquierda): selector superior entre **«Recuerdos con ‹persona›»** y **«Red de ‹persona›»**. La pestaña «Red» muestra la red privada en ancho completo, con candado de privacidad, botón «+ Agregar relación» y estados vacío/error.
  - Columna derecha (320 px, debajo de «Datos de…»): tarjeta «Relaciones de ‹persona›» siempre en vista **Lista**, mostrando inicialmente las **primeras 5** relaciones (agrupadas) con botón **«Ver más (N)»** / **«Ver menos»** cuando hay más de 5.
- **Celular (`< lg`):** pestaña «Relaciones · N», junto a «Recuerdos · N» y «Datos». Dentro de «Relaciones» se muestra el control segmentado **Lista | Red** (recordado en el navegador).
- **Cabecera de tarjeta:**
  - título «Relaciones de Paty» con el conteo «· 7»;
  - en celular, control segmentado **Lista | Red**;
  - línea fija con candado: «Solo tú lo ves. No se avisa a nadie.».
- **Botón al final:** «+ Agregar relación» (contorno, ancho completo).

### Vista «Lista» (siempre en escritorio; por defecto en celular)

- Agrupada por categoría (**Familia**, **Trabajo y escuela**, **Amistades**, **Mascotas**).
- Muestra inicialmente hasta 5 relaciones manteniendo los encabezados de grupo y un botón **«Ver más (N)»** / **«Ver menos»** si hay más de 5.
- Cada fila:
  - avatar con iniciales o foto, con el color del grupo (morado familia, azul trabajo/escuela, verde amistades, ámbar mascotas);
  - nombre, y «· tiene Dandays» si la persona está vinculada;
  - debajo, cómo se ve desde el otro lado: «Paty aparece como «hija»»; en relaciones simétricas: «Se ven como hermanas» / «Se ven como amigas»;
  - a la derecha, la etiqueta de la relación en píldora («Papá», «Esposo», «Mascota»);
  - menú «⋯» con **Editar relación** y **Quitar relación**.
- Tocar el nombre lleva al perfil de esa persona.

### Vista «Red»

- Red en **SVG propio** (sin librería nueva), centrada en la persona del perfil (círculo morado grande).
- Las relacionadas van alrededor, con su nombre y píldora de relación; cada línea lleva el color de su grupo.
- **Escritorio (columna principal):** hasta **12** nodos visibles; **celular (pestaña Relaciones):** hasta **7** nodos visibles. Si hay más, un nodo gris «+N» (línea punteada) que expande o vuelve a la lista.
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

## 4. Componentes implementados

Dentro de `features/persons` (no importa de otras features):
- `usePersonRelations.ts` y `personRelations.reducer.ts`: estado compartido de relaciones, lista compacta (primeros 5 + «Ver más»), persistencia de vista móvil y acciones CRUD;
- `PersonRelationsCard.tsx`: tarjeta lateral con vista Lista (y toggle Lista/Red en celular);
- `PersonRelationsGraphPanel.tsx` y `PersonRelationsGraph.tsx`: panel de «Red de ‹persona›» en la columna principal de escritorio (hasta 12 nodos) y SVG propio;
- `PersonRelationsModals.tsx`, `PersonRelationModal.tsx`, `PersonRelationPickStep.tsx`, `PersonRelationConfigureStep.tsx` y `usePersonRelationModal.ts`: modal de agregar/editar en 2 pasos y confirmación de quitar;
- `lib/person-relations.ts` y `relation-styles.ts`: catálogo de 26 tipos con forma inversa y estilos por grupo.

## Checklist

- [x] Migración `20_person_relationships` (`person_relations` y enums).
- [x] Endpoints `GET/POST/PATCH/DELETE /persons/:personId/relations` y error `PERSON_RELATION_EXISTS`.
- [x] Pestaña «Red de ‹persona›» en la columna principal de escritorio y tarjeta lateral en Lista (top 5 + «Ver más»).
- [x] Pestaña «Relaciones» en celular con Lista y Red.
- [x] Modal agregar/editar con vista previa de la inversa.
- [x] Estados: cargando, vacío, sin otras personas, error, repetida, quitar.
