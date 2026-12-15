# Pantallas · Mi perfil

Estas pantallas son para quien las implementa en el frontend.

- Contrato del backend: `docs/contratos/PERFIL.md`.
- Diseños: lienzo Design, sección «Dandays nuevo · Mi cuenta», tableros `Mi-Perfil` (escritorio), `M-Mi-Perfil` (celular, editando) y `Mi-Perfil-Estados` (estados y diálogos).

## Rutas y entradas

| Ruta | Qué muestra |
|---|---|
| `/cuenta/perfil` | Mi perfil. |
| `/cuenta/seguridad` | «Estamos construyendo esta sección». |
| `/cuenta/privacidad` | «Estamos construyendo esta sección». |
| `/cuenta/membresia` | «Estamos construyendo esta sección». |
| `/cuenta/ayuda` | «Estamos construyendo esta sección». |
| `/cuenta/comentarios` | «Estamos construyendo esta sección». |

- Agregar las rutas a `lib/routes.ts`:
  - `accountProfile`, `accountSecurity`, `accountPrivacy`, `accountBilling`, `accountHelp`, `accountFeedback`.
  - Las páginas viven en `app/(app)/cuenta/…`, dentro del layout con sesión y perfil.
- Las rutas de «en construcción» existen desde ya para que los enlaces nunca lleven a un 404. Cuando se diseñe cada pantalla, solo se cambia su `page.tsx`.
- **Menú de cuenta** (`features/navigation/components/AccountMenuContent.tsx`):
  - Las 6 filas dejan de ser `DisabledMenuRow` con «Próximamente». Pasan a ser enlaces a sus rutas y cierran el menú al navegar.
  - «Mejorar» lleva a `/cuenta/membresia`.
  - La fila de la ruta activa lleva `aria-current="page"`.
- En celular se llega a todo desde la pestaña **Tú**, que ya abre el menú de cuenta.

## Componente «Estamos construyendo esta sección»

Es un componente neutro nuevo: `components/molecules/UnderConstruction.tsx`. No sabe de qué sección se trata: recibe el texto y la acción.

```tsx
<UnderConstruction
  title="Cuenta y seguridad"
  description="Aquí podrás cambiar tu correo y tu contraseña. Estamos construyendo esta sección."
  backHref={routes.accountProfile}
  backLabel="Volver a Mi perfil"
/>
```

- Arma la pantalla con lo que ya hay: `StatusPanel` + `StatusIcon tone="brand"` (con un icono de herramienta o de reloj) + `StatusTitle` + `StatusText` + `StatusActions` con `ActionLink`.
- El título es el nombre de la sección, para que se sepa dónde estás. Debajo va una línea con lo que habrá ahí y la frase «Estamos construyendo esta sección».
- Cada sección tiene su texto en el `copy.ts` de su feature (o en `features/navigation/copy.ts` mientras no exista la feature):

| Ruta | Descripción |
|---|---|
| Cuenta y seguridad | «Aquí podrás cambiar tu correo y tu contraseña.» |
| Privacidad | «Aquí podrás decidir quién te encuentra y quién te manda solicitudes.» |
| Membresía y pagos | «Aquí podrás ver tu plan, tu espacio y mejorar tu membresía.» |
| Ayuda | «Aquí encontrarás respuestas a las dudas más comunes.» |
| Dejar un comentario | «Aquí podrás contarnos qué mejorar de Dandays.» |

- La acción es «Volver a Mi perfil» cuando se llega desde Mi perfil o desde el menú. Basta con un solo enlace fijo; no hace falta leer de dónde vino.
- El título recibe el foco al cargar (`StatusTitle` ya lo hace), para lectores de pantalla.

## Mi perfil (`/cuenta/perfil`)

El código vive en `features/profile`, que ya tiene el registro. Reutilizar:
- `AvatarPicker` (`components/molecules`) para la foto.
- `useUsernameAvailability` y `UsernameStatus` para el usuario.
- `lib/avatar-upload.ts` (`resizeAvatarIfNeeded`, `uploadPreparedAvatar`, `createAvatarUploadSchema`) para subir la foto.
- `ConfirmDialog`, `Toast`, `FormField` y `TextField`.

Los datos vienen de `useProfile()` (lo que ya trae el layout con `GET /me`). No hace falta otra consulta.

### Estructura

**Escritorio:** dos columnas.
- **Izquierda, tarjeta «Tu información»:**
  - texto de apoyo «Es lo que ven quienes te buscan en Dandays y quienes no te pusieron un apodo.»;
  - foto con «Cambiar foto» y «Quitar» (este último solo si hay foto);
  - nombre con contador `8/50`;
  - usuario con `@` fijo al inicio y estado a la derecha del campo;
  - pie con el estado («Sin cambios» o «Cambios sin guardar»), «Descartar» y «Guardar cambios».
- **Derecha, tarjeta morada «Así te ven»:**
  - «Cuando te buscan»: foto, nombre y `@usuario`, con los valores **que se están escribiendo** (vista previa local, sin llamar a nadie);
  - «Si te pusieron un apodo»: un ejemplo fijo, «Ana de la prepa · solo lo ve Sofía», con la frase de que cada quien puede guardarte con su propio apodo y foto.
- **Derecha, tarjeta «Tu cuenta»** con 3 filas-enlace y una nota:
  - **Correo y contraseña** → `/cuenta/seguridad`. Subtítulo: el correo enmascarado.
  - **Plan <nombre>** → `/cuenta/membresia`. Subtítulo: «320 MB de 1 GB» y la barra de uso, con `formatStorageBytes` y la misma cuenta que el menú de cuenta.
  - **Privacidad** → `/cuenta/privacidad`. Subtítulo: «Quién puede encontrarte y mandarte solicitudes».
  - Abajo: «En Dandays desde marzo de 2025», a partir de `createdAt` con `lib/format-date.ts` (mes y año).

**Celular:**
- Barra superior con flecha atrás y «Mi perfil». La flecha regresa a donde estabas o, si no hay historial, a `/`.
- Foto grande centrada, con botón de cámara encima, y debajo el nombre y el `@usuario` guardados.
- Tarjeta con nombre y usuario.
- «Así te ven», reducida a una sola fila.
- «Tu cuenta» con las mismas 3 filas.
- Con cambios pendientes aparece una barra fija encima de la barra de pestañas: «Cambios sin guardar», «Descartar» y «Guardar».

### Correo enmascarado

- Se lee de la sesión de Supabase en el servidor (`supabase.auth.getUser()` en la página) y se pasa ya enmascarado al componente. El correo completo nunca llega al cliente desde esta pantalla.
- La regla vive en `lib/mask-email.ts`, con pruebas: las 2 primeras letras de la parte local, luego `••••`, luego `@dominio`.
  - `ana.ruiz@gmail.com` → `an••••@gmail.com`
  - Si la parte local tiene 2 letras o menos, se muestra solo la primera: `a••••@x.com`.

### Foto

- Se guarda **en cuanto termina de subir**, sin esperar a «Guardar cambios»:
  1. Pedir la subida con `POST /me/avatar-upload`.
  2. Subir el archivo con `uploadPreparedAvatar`.
  3. Guardar con `PATCH /me` y `{ avatarPath }`.
- Mientras sube, encima de la foto va un velo con el porcentaje y al lado «Subiendo tu foto…». Los botones de foto quedan desactivados.
- **Quitar:** abre un menú (en celular, hoja desde abajo) con «Subir otra foto» y «Quitar foto». «Quitar foto» manda `PATCH /me` con `{ avatarPath: null }` y se muestran las iniciales.
- **Errores:** se muestran en un `InlineAlert` bajo la foto.
  - Archivo de más de 5 MB: «La imagen pesa más de 5 MB. Elige una más ligera.».
  - Tipo no permitido: «Usa una imagen JPG, PNG o WebP.».
  - Falló la subida: «No pudimos subir tu foto. Inténtalo otra vez.».
- Al terminar: un `Toast` con «Guardamos tu foto» y `router.refresh()`, para que el menú de cuenta y la barra lateral muestren la foto nueva.

### Nombre

- Va de 1 a 50 caracteres y el contador se actualiza al escribir.
- Vacío: «Escribe tu nombre.» y no deja guardar.

### Usuario

- Se escribe sin `@` y se normaliza igual que en el registro (`normalizeUsername`: minúsculas y sin espacios).
- **Si es igual al actual**, no se consulta la disponibilidad y el estado dice «Es tu usuario» (gris, con check).
- Si cambia, se revisa la disponibilidad 400 ms después de dejar de escribir (`useUsernameAvailability`). Estados:

| Estado | Qué se ve |
|---|---|
| Revisando | Spinner y «Revisando…». |
| Libre | Borde verde, check y «Está libre». |
| Ocupado | Borde rojo y «Ocupado». Debajo, «Ese usuario ya lo usa alguien más. Prueba con otro:» y hasta 3 `Chip` con las `suggestions`. Tocar una la escribe en el campo y vuelve a revisar. |
| Formato no válido | Borde rojo y el mensaje de la regla que falla: «No puede llevar dos puntos seguidos.», «No puede empezar ni terminar con punto.», «Usa de 3 a 30 caracteres.» o «Solo letras, números, punto (.) y guion bajo (_).». |
| Sin escribir nada | La regla general: «De 3 a 30 caracteres: letras, números, punto (.) y guion bajo (_).». |

- El estado se anuncia con `aria-live="polite"`, como ya hace `UsernameStatus`.
- Hay que ampliar `useUsernameAvailability` para recibir el usuario actual (y devolver un estado `current`) y para devolver las `suggestions`.

### Guardar

- «Guardar cambios» se activa solo si el nombre o el usuario cambiaron y todo es válido. Si el usuario está «Revisando» u «Ocupado», sigue desactivado.
- **Si el usuario cambió**, antes de guardar se abre `ConfirmDialog`:
  - Título: «¿Cambiar tu usuario a @ana.ruiz.m?».
  - Texto: «Quien te busque como **@ana.ruiz** ya no te encontrará, y alguien más podrá usarlo. Tus personas, vínculos y recuerdos no cambian.».
  - Botones: «Cancelar» y «Cambiar usuario».
- Se manda `PATCH /me` solo con los campos que cambiaron, desde una Server Action en `features/profile/actions.ts` (`updateProfileAction`). Reutilizar el mapeo de errores de campos de `createProfileAction`.
- Mientras guarda, el botón dice «Guardando…» con spinner, y «Descartar» queda desactivado.
- **Si sale bien:** `Toast` con «Guardamos tus cambios», `router.refresh()` y el pie vuelve a «Sin cambios».
- **Si responde `USERNAME_TAKEN`** (alguien lo tomó mientras tanto): el campo pasa a «Ocupado» y se vuelven a pedir sugerencias.
- **Error de red o `INTERNAL_ERROR`:** `InlineAlert` en el pie: «No pudimos guardar tus cambios. Revisa tu conexión e inténtalo otra vez.». Lo que se escribió se conserva.
- **Descartar** regresa los campos a lo guardado, sin preguntar.

### Salir con cambios sin guardar

- Si hay cambios en nombre o usuario y se toca un enlace interno (menú, pestañas o filas de «Tu cuenta»), se abre `ConfirmDialog`:
  - Título: «¿Salir sin guardar?».
  - Texto: «Cambiaste tu nombre y no lo has guardado. Si sales, se pierde el cambio.».
  - Botones: «Seguir editando» y «Salir sin guardar» (en rojo).
- Al cerrar o recargar la pestaña se usa `beforeunload` (el aviso nativo del navegador).
- La foto no cuenta, porque ya se guardó sola.

## Estados de la pantalla

| Estado | Qué se ve |
|---|---|
| Cargando | Esqueleto: círculo de foto, dos líneas y dos campos. En la práctica casi no se ve, porque el perfil viene del layout. |
| Sin foto | Iniciales en el círculo lila. No aparece «Quitar». |
| Sin cambios | Botones desactivados y «Sin cambios». |
| Con cambios | Botones activos y «Cambios sin guardar» en morado. En celular, la barra fija. |
| Guardando | «Guardando…» con spinner. |
| Error al guardar | `InlineAlert` rojo en el pie. |
| Guardado | `Toast` «Guardamos tus cambios». |

## Accesibilidad

- Cada campo tiene su `label` y su mensaje enlazado con `aria-describedby`. Los errores usan `aria-invalid`.
- El botón de cámara sobre la foto tiene `aria-label="Cambiar foto de perfil"`.
- Los diálogos atrapan el foco y lo devuelven al botón que los abrió (`ConfirmDialog` ya lo hace).
- Las sugerencias de usuario son botones (`Chip`) que se pueden usar con teclado.
- Las áreas táctiles miden al menos 44 px en celular.

## Lo que se puede hacer hoy, sin esperar al backend

- Las rutas `/cuenta/*`, el componente `UnderConstruction` y el menú de cuenta con enlaces.
- La pantalla completa con los datos de `useProfile()`, el correo enmascarado y «Así te ven».
- Subir y cambiar la foto, que ya funciona con `POST /me/avatar-upload`. Lo único que falta para guardarla es `PATCH /me`.
- La fecha de alta y las sugerencias de usuario se muestran en cuanto el backend agregue `createdAt` y `suggestions`. Mientras tanto se ocultan si no vienen.

## Checklist

- [x] Rutas en `lib/routes.ts` y páginas en `app/(app)/cuenta/`.
- [x] `components/molecules/UnderConstruction.tsx` y su entrada en `docs/FRONTEND.md`.
- [x] Menú de cuenta con enlaces, `aria-current` y «Mejorar» hacia membresía.
- [x] `lib/mask-email.ts` con pruebas.
- [x] `updateProfileAction` y sus pruebas (solo nombre, usuario ocupado, error de red).
- [x] `useUsernameAvailability` con usuario actual y sugerencias, con pruebas.
- [x] Foto: subir, guardar sola, quitar y errores.
- [x] Confirmar cambio de usuario y salir sin guardar.
- [x] `router.refresh()` después de guardar, para que el menú y la barra lateral se actualicen.
- [x] Revisar en 390 px que la barra fija no tape el último bloque.
