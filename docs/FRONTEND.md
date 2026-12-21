# Frontend

Next.js 16 con App Router, React 19, TypeScript, Tailwind 4 y Vitest 5, en `frontend/`.

## Decisiones

| Tema | Decisión |
|------|----------|
| Rutas | App Router: `layout.tsx`, `page.tsx`, `loading.tsx`, `error.tsx` y grupos de rutas. La URL es la fuente de verdad de la pantalla activa. |
| Sesión | Supabase con `@supabase/ssr`: la sesión vive en cookies, `src/proxy.ts` refresca la sesión en rutas no públicas y protege las rutas. |
| Formularios | Server Actions + `useActionState` + Zod (a través de `useFormAction` y `parseFormData`). Sin librería de formularios. |
| Componentes | Atomic Design: `atoms`, `molecules`, `organisms`. Las plantillas son los `layout.tsx`. Variantes visuales siempre como prop de unión cerrada (`variant`, `size`, `tone`), nunca un componente distinto por color/estilo. |
| Lógica | En hooks. `useReducer` (máximo 3 `useState` vigilado por ESLint) con estado, acciones y función pura en su propio archivo `*.reducer.ts` separado del hook y del componente. |
| Estado global | Un contexto por responsabilidad, siempre con `value` memoizado (`useMemo`): `ToastProvider` (errores y avisos), `ProfileProvider` (perfil de la app, solo dentro de `(app)`), `NotificationsProvider` (conteo/polling de avisos) `LinkRequestModalProvider` (modal global de aceptar solicitud) y `PersonQuickCreateProvider` (abre el diálogo global «Agregar persona», `GlobalCreatePersonDialog`, desde otras features como el selector de menciones del recuerdo). `AuthStateListener` no es contexto: solo escucha los cambios de sesión. |
| Backend | `openapi-fetch` tipado con `src/lib/api/schema.d.ts`, generado desde `backend/openapi.json` con `npm run api:types`. Solo se llama desde el servidor. |
| Estilos | Solo Tailwind. Los colores y fuentes del diseño viven como tokens en `globals.css` (`@theme`). |
| Testing | Vitest 5 (`vitest.config.mts`) con dos proyectos: `unit` (`*.test.ts` en `node`) y `ui` (`*.test.tsx` en `jsdom` + Testing Library). |
| Textos | Código en inglés. URLs y textos visibles en español. |

## Estructura

```
src/
  app/                    solo rutas: page, layout, error, route handlers
    (auth)/(split)/       entrar y crear cuenta (panel morado + formulario)
    (auth)/(card)/        restaurar, nueva contraseña, enlace vencido (tarjeta centrada)
    (app)/                pantallas con sesión y perfil
    (onboarding)/         /bienvenida: crear el perfil de la app
    auth/confirm/route.ts verifica enlaces de correo (token_hash o code)
    auth/callback/route.ts canjea el código de Google o Apple
    auth/signout/route.ts limpia sesión local ante 401 del backend y manda a /entrar
    error.tsx             pantalla de error global con reintento
    not-found.tsx         404 público (o botones de app si hay sesión), más (app)/not-found.tsx dentro del shell
  components/
    atoms/                Avatar, avatar-tone, BrandLogo, Button, Checkbox, Chip, DateInput, IconButton, Input, Label, Link, Radio, Select, Spinner, Switch, Textarea, UnstyledButton, icons
    molecules/            FormField, TextField, DateField, SelectField, SearchInput, PasswordField, PasswordRulesChecklist, SubmitButton, AvatarPicker, AvatarStack, Breadcrumbs, Checklist, ConfirmDialog, DashboardCard, DropdownMenu, FieldError, InlineAlert, Modal, RetryPanel, StatusPanel, StatusTitle, TextDivider, Toast, UnderConstruction
    organisms/            AppShell, CardScreen, CardWithAsideScreen, SplitScreen, ToastViewport
  features/<dominio>/     account, auth, membership, memories, navigation, notifications, persons, profile (components, hooks, actions, queries, schemas, copy)
  hooks/                  hooks compartidos entre features (useFormAction, useDismissibleLayer, usePasswordRules)
  providers/              ToastProvider, ProfileProvider, NotificationsProvider, LinkRequestModalProvider, PersonQuickCreateProvider, AuthStateListener, TimezoneSync y AppProviders
  lib/api/                client.ts (openapi-fetch con el token, server-only), auth-guard.ts (requireAuthenticatedApi / redirectOnAuthError), errors.ts (ApiErrorCode tipado desde OpenAPI), me.ts, schema.d.ts (generado)
  lib/supabase/           server.ts, client.ts, proxy.ts, session.ts, storage.ts
  lib/                    env.ts, routes.ts, action-result.ts, app-copy.ts, app-today.ts, attempt.ts, avatar-upload.ts, brand.ts, format-bytes.ts, format-date.ts, format-money.ts, initials.ts, mask-email.ts, password-rules.ts, today.ts
  test/                   env.ts, setup-dom.ts, next-redirect.ts
  proxy.ts
eslint-rules/             no-comments, feature-boundaries, max-use-state (máx. 3 useState por componente/hook), no-raw-controls (prohíbe controles HTML crudos fuera de src/components/) y reducer-in-dedicated-file (obliga a extraer reducers a *.reducer.ts)
vitest.config.mts
```

## Catálogo de componentes (reutilizar, no duplicar)

Antes de crear un componente nuevo, revisar esta lista. Si cambia solo el estilo/tamaño/color, se agrega una variante de unión cerrada al componente existente; solo se crea un componente aparte cuando cambia el **rol o contrato**.

### Botones y enlaces
- **`Button`** (`components/atoms/Button.tsx`): botón interactivo base para acciones en cliente (`type="button"` por defecto). Ya incluye todos los estados (`cursor-pointer`, `hover`, `active`, arito `focus-visible`, `disabled`) y estado de carga opcional (`loading?: boolean`, que deshabilita y muestra `<Spinner>`).
  - `variant`: `'primary' | 'secondary' | 'ghost' | 'danger' | 'danger-ghost'` (default `'primary'`; usar `'danger'` para confirmaciones destructivas y `'danger-ghost'` para acciones destructivas sutiles).
  - `size`: `'md' | 'sm'` (default `'md'`).
  - Exporta `buttonClassName(variant, className, size)` para que derivados que no son `<button>` compartan exactamente los mismos estilos sin duplicarlos.
- **`IconButton`** (`components/atoms/IconButton.tsx`): botón circular de solo icono con `aria-label` obligatorio en TypeScript (`variant: 'ghost' | 'surface' | 'primary' | 'dark'`, `size: 'xs' | 'sm' | 'md' | 'lg'`, `active?: boolean`). Usar en barras de herramientas, visor, botones cerrar y FAB móvil.
- **`Chip`** y **`RemovableChip`** (`components/atoms/Chip.tsx`): filtros seleccionables, pestañas pill y fichas removibles con botón `×` accesible (`variant: 'default' | 'subtle' | 'dashed'`, `size: 'sm' | 'md'`, `selected?: boolean`).
- **`UnstyledButton`** (`components/atoms/UnstyledButton.tsx`): botón base para superficies interactivas de dominio (mosaicos de galería, filas seleccionables, triggers de navegación) que garantiza `type="button"`, `cursor-pointer` y aro `focus-visible`.
- **`SubmitButton`** (`components/molecules/SubmitButton.tsx`): envuelve a `<Button type="submit" loading={pending}>`. Recibe `variant` (`'primary' | 'secondary' | 'ghost' | 'danger' | 'danger-ghost'`) y `size` igual que `Button`. Usar en formularios con `useFormAction` o `useFormStatus`.
- **`ButtonLink`** (`components/atoms/Link.tsx`): `<NextLink>` con apariencia de botón usando `buttonClassName(variant, className, size)`. Usar cuando un CTA principal/secundario navega a otra ruta.
- **`TextLink`** y **`ActionLink`** (`components/atoms/Link.tsx`): `TextLink` para enlaces dentro de texto corrido; `ActionLink` para enlaces independientes tocables (`min-h-11`, con icono opcional, p. ej. «Volver a entrar»).

### Marca
- **`BrandLogo`** (`components/atoms/BrandLogo.tsx`): renderiza cualquiera de los logos definidos en `lib/brand.ts` (`brandAssets.full`, `wordmark`, `symbol`, `micro`).
  - `tone`: `'brand'` (color índigo original sobre fondos claros) o `'inverse'` (blanco nítido sobre paneles morados `bg-primary`).
  - `size`: `'sm' | 'md' | 'lg'`.

### Campos y formularios
- **`FormField`** (`components/molecules/FormField.tsx`): contenedor vertical estándar (`Label` + `labelAside` opcional → control → `hint` → `FieldError`) y helper `fieldAccessibilityProps(id, error, hintId)`. Usar como base de cualquier campo vertical nuevo (`TextField`, `DateField`, `SelectField`, etc.).
- **`Input`** (`components/atoms/Input.tsx`), **`TextField`** y **`PasswordField`** (`components/molecules/`): `Input` acepta solo `type: 'text' | 'email' | 'password' | 'tel' | 'url' | 'number'` (TypeScript bloquea `date`/`search`/`radio`/`checkbox`), `size: 'md' | 'sm'`, `variant: 'default' | 'plain'` y `padding: 'default' | 'trailing-action'`.
- **`DateInput`** (`components/atoms/DateInput.tsx`) y **`DateField`** (`components/molecules/DateField.tsx`): selector de fecha centralizado con contrato agnóstico al proveedor (`value: string` ISO `YYYY-MM-DD`, `onValueChange: (value: string) => void`, `size: 'md' | 'sm'`). Permite cambiar el picker nativo por shadcn/ui Calendar tocando únicamente `DateInput.tsx`.
- **`Select`** (`components/atoms/Select.tsx`) y **`SelectField`** (`components/molecules/SelectField.tsx`): selectores con `size: 'md' | 'sm'` y `shape: 'field' | 'pill'`.
- **`SearchInput`** (`components/molecules/SearchInput.tsx`): buscador con `SearchIcon` integrado (`size: 'md' | 'sm'`, `shape: 'field' | 'pill'`, botón opcional de limpiar `onClear`/`clearLabel` y `loading?: boolean`).
- **`Textarea`** (`components/atoms/Textarea.tsx`): área de texto con `variant: 'default' | 'plain'`.
- **`Checkbox`** (`components/atoms/Checkbox.tsx`), **`Radio`** (`components/atoms/Radio.tsx`) y **`Switch`** (`components/atoms/Switch.tsx`): controles horizontales independientes (no van dentro de `FormField`). `Switch` usa `role="switch"` con `aria-checked`.
- **`Avatar`** (`components/atoms/Avatar.tsx`, `'use client'`): círculo de foto de perfil con fallback a iniciales (`size: 'xs' | 'sm' | 'md' | 'lg'`, `tone: 'lilac' | 'peach' | 'sky' | 'sand' | 'mint' | 'rose'`; el helper `avatarToneFor(seed)` vive en `components/atoms/avatar-tone.ts` para usarse tanto en Server como en Client Components). Usa `<Image fill unoptimized />` para renderizar URLs firmadas sin depender del optimizador de Next y cae automáticamente a iniciales mediante `onError` si la URL vence o falla (reintentando solo si cambia `src`).
- **`AvatarPicker`** (`components/molecules/AvatarPicker.tsx`): selector de foto circular construido sobre `Avatar` (soporta `initialSrc`, `canRemoveInitial`, `size`, `tone`, `layout="responsive" | "row"` y callbacks `onFileChange`/`onRemove`), reutilizado por `/bienvenida` y `PersonFormModal`.
- **`Modal`** (`components/molecules/Modal.tsx`, `'use client'`) y **`ConfirmDialog`** (`components/molecules/ConfirmDialog.tsx`): diálogos accesibles (`role="dialog"`, `size: 'sm' | 'md' | 'lg'`, pila de modales para que `Escape` cierre solo el superior, bloqueo de cierre con `busy`, bloqueo de scroll del `body`) para formularios y confirmaciones destructivas (`Button variant="danger"`).
- **`Breadcrumbs`** (`components/molecules/Breadcrumbs.tsx`), **`AvatarStack`** (`components/molecules/AvatarStack.tsx`), **`DashboardCard`** (`components/molecules/DashboardCard.tsx`) y **`DropdownMenu`** (`components/molecules/DropdownMenu.tsx`): primitivas neutras al dominio para migas de pan (`aria-current="page"`), caritas encimadas con `+N`, tarjetas de tablero y menú `⋯` con roles `menu`/`menuitem`.
- **`AppShell`** (`components/organisms/AppShell.tsx`): contenedor de navegación neutro al dominio con `sidebarMode` (`'expanded' | 'collapsed' | 'auto'`), slots para barra izquierda en escritorio (`sidebarHeader`, `sidebarNav`, `sidebarFooter`), barra superior móvil opcional (`mobileHeader`) y barra inferior fija en móvil (`mobileBottomBar`). Lo compone `AppNavigationShell` (`features/navigation/`) dentro de `app/(app)/layout.tsx`.

### Retroalimentación y pantallas de estado
- **`Toast`** (`components/molecules/Toast.tsx`): recibe `variant: 'success' | 'error' | 'info'`. Se dispara siempre desde `useToast()` (`toast.success`, `toast.error`, `toast.info`).
- **`StatusPanel`** (`components/molecules/StatusPanel.tsx`, Server Component) + **`StatusTitle`** (`StatusTitle.tsx`, `'use client'` con foco automático al montar): pantallas de confirmación, error o enlace vencido. `StatusIcon` acepta `tone: 'brand' | 'success' | 'warning'`.
- **`RetryPanel`** (`components/molecules/RetryPanel.tsx`): tarjeta de error recuperable con botón de reintento para secciones cargadas en cliente o Server Components.
- **`UnderConstruction`** (`components/molecules/UnderConstruction.tsx`): pantalla neutra de sección en construcción basada en `StatusPanel`, reutilizada por `/cuenta/{ayuda,comentarios}`.
- **`InlineAlert`** (`components/molecules/InlineAlert.tsx`): aviso fijo dentro de una pantalla (`tone: 'danger' | 'brand'` e ícono opcional, p. ej. `?error=oauth` o `?next=` en login).

## Helpers y hooks compartidos

- **`useFormAction(action, { successMessage? })`** (`hooks/useFormAction.ts`): maneja `useActionState`, envío con `onSubmit` + `startTransition` (preserva lo escrito si falla), bloqueo de doble envío mientras `pending`, foco automático al primer `[aria-invalid="true"]` cuando hay `fieldErrors`, toast en errores generales y captura de fallos de red (dejando pasar redirects de Next).
- **`useDismissibleLayer(ref, enabled, onDismiss)`** (`hooks/useDismissibleLayer.ts`): cierre unificado por clic fuera (`pointerdown`) y tecla `Escape` (notificando `'escape' | 'outside'` para restaurar foco al trigger), reutilizado por `DropdownMenu`, `AppNavigationShell` y `NotificationsBellPopover`.
- **`parseFormData(formData, schema)`**, **`success`**, **`failure`**, **`fieldErrorOf`**, **`isNextNavigationError`** y **`callServerAction(invoke, fallbackMessage?)`** (`lib/action-result.ts`): contrato estándar de todas las Server Actions; `callServerAction` envuelve llamadas imperativas en cliente para atrapar fallos de red/runtime dejando pasar `NEXT_REDIRECT` y `NEXT_NOT_FOUND`.
- **`requireAuthenticatedApi()` y `redirectOnAuthError(status, errorBody)`** (`lib/api/auth-guard.ts`, `server-only`): guardia centralizada para Server Actions y queries del servidor; redirige a `/auth/signout` en 401/`UNAUTHORIZED` y a `/bienvenida` en `ONBOARDING_REQUIRED`.
- **`routes`** y **`toSafeRedirectPath(candidate, fallback)`** (`lib/routes.ts`): mapa único de rutas y sanitización contra open redirect (bloquea dominios externos, backslashes, caracteres de control y `/auth/signout`).
- **`appCopy`** (`lib/app-copy.ts`): nombre de la app y mensajes genéricos compartidos (`checkFields`, `unexpected`, pantalla de error).
- **`formatStorageBytes`, `formatStorageGb`** (`lib/format-bytes.ts`), **`formatMoney`** (`lib/format-money.ts`), **`maskEmail`** (`lib/mask-email.ts`), **`calendarTodayIn` / `resolveTimeZone` / `getAppToday`** (`lib/today.ts`, `lib/app-today.ts`, lee cookie `dandays_tz` sincronizada por `TimezoneSync` con fallback `America/Mexico_City`) y **`formatBirthdayShort`, `formatBirthdayFull`, `formatAddedDate`, `formatMemberSince`, `formatLongDate`** (`lib/format-date.ts`): formatos y fechas de calendario en español sin desplazamiento por zona horaria; el correo se enmascara siempre en el servidor.
- **`uploadPreparedAvatar`, `resizeAvatarIfNeeded`, `createAvatarUploadSchema`, `hasSelectedFile`** (`lib/avatar-upload.ts`): flujo compartido de avatares para `/bienvenida` y `/personas`. Reduce imágenes mayores a 512×512 en el navegador (WebP/JPEG), valida tipo y peso (máx. 5 MB), pide el ticket al endpoint correspondiente y sube con `uploadFileToSignedUrl`.
- **`uploadFileToSignedUrl(bucket, path, token, file)`** (`lib/supabase/storage.ts`): sube archivos desde el navegador a Supabase Storage con URL firmada sin acoplar las features al SDK.
- **`createSupabaseServerClient()`** y **`createEphemeralSupabaseClient()`** (`lib/supabase/server.ts`): el primero llama `await io()` de `next/cache` antes de leer `cookies()` para ser compatible con `cacheComponents` + `partialPrefetching` en Next 16.5; el segundo verifica credenciales sin persistir cookies (cambio de contraseña).
- **`password-rules.ts` (`lib/`)**, **`usePasswordRules` (`hooks/`)** y **`PasswordRulesChecklist` (`components/molecules/`)**: reglas y checklist de contraseña compartidos entre `features/auth/` y `features/account/`.

## Reglas

- **Server Components por defecto.** `'use client'` solo en las hojas que necesitan interacción.
- **`app/` solo declara rutas.** La página compone componentes de `features/`; no lleva lógica.
- **`components/` es neutral al dominio.** Sin textos, tipos ni rutas de negocio. Protegido por **allowlist** en ESLint: no importa de `features/` ni `providers/`, solo permite `hooks/useDismissibleLayer` de `hooks/` y `lib/initials` de `lib/`.
- **Fronteras de servidor y SDK:** `lib/api/{client,auth-guard,me}.ts`, `lib/supabase/{server,session}.ts` y los `queries.ts` llevan `import 'server-only'`. ESLint restringe `openapi-fetch` a `src/lib/api/`, `@supabase/*` a `src/lib/supabase/` y el cliente browser a `src/lib/supabase/` + `AuthStateListener`.
- **Un `features/` no importa de otro `features/`.**
- **Sin `useEffect` para derivar estado.** Se deriva en el render, se reinicia con `key` o se maneja en el evento. `useEffect` solo sincroniza sistemas externos (suscripción de Supabase, limpieza de timers o `ObjectURL`, debounce remoto).
- **`useRef` solo para el DOM o handles externos** (timers, `<input>`, `<form>`). Nada de `prevRef` ni `didInitRef`.
- **React 19:** `use(Context)` en lugar de `useContext`, sin `forwardRef`.
- **Composición y variantes de unión cerrada** antes que props booleanas o componentes duplicados por estilo.
- **Sin barrel files** (`index.ts` que reexporta). Se importa directo del archivo.
- **Render condicional con ternario**, no con `&&`.
- **Sin comentarios en el código**, igual que en el backend.
- **ESLint vigila las reglas:** sin comentarios (`no-comments`), límites de `components/` por allowlist, fronteras de SDK (`openapi-fetch` / `@supabase/*`) y entre `features/` (`feature-boundaries`), máximo 3 `useState` por componente o hook (`max-use-state` → usar `useReducer`), reducers en archivo dedicado `*.reducer.ts` (`reducer-in-dedicated-file`), cero controles HTML crudos en `features/` y `app/` (`no-raw-controls`), sin `value={{ ... }}` sin memoizar en contextos, sin `useEffect` sin arreglo de dependencias, sin `&&` condicional en JSX, sin reexportaciones, sin `useContext` ni `forwardRef`, `no-unused-vars` / `no-unused-expressions` como error, y reglas con chequeo de tipos (`@typescript-eslint/switch-exhaustiveness-check` y `@typescript-eslint/no-floating-promises`).

## Errores

- Una Server Action devuelve `{ ok: true, data }` o `{ ok: false, error: { message, fieldErrors? } }`.
- Los errores de un campo se muestran junto al campo y mueven el foco al primer campo inválido.
- Los errores generales y los inesperados se muestran como toast con `useToast()`.
- Los mensajes de Supabase se traducen a mensajes claros en español en `features/auth/errors.ts`; nunca se muestra el texto crudo del proveedor.

## Sesión

- `proxy.ts` deja pasar rutas públicas (`/enlace-vencido`, `/auth/*`) sin tocar sesión; en el resto refresca la sesión y redirige según corresponda.
- El servidor es la fuente de verdad de la sesión: quien necesita el usuario lo lee con `getSessionUser()` (`lib/supabase/session.ts`) dentro de `<Suspense>` (`cacheComponents` está activo).
- Si el backend responde `401` con cookies aún presentes, se redirige a `/auth/signout` (limpia la sesión local y manda a `/entrar`) para evitar bucles de redirección.
- `AuthStateListener` es la única suscripción a cambios de sesión en el navegador. No guarda estado ni expone contexto: ante `SIGNED_OUT` llama `router.refresh()`.
- `/nueva-contrasena` exige sesión (la da el enlace de recuperación); sin ella el proxy manda a `/enlace-vencido`.
- Las llamadas al backend llevan el token de la sesión en `Authorization: Bearer`.
- Google y Apple están deshabilitados («Próximamente») hasta configurar los proveedores; `/auth/callback` se queda listo.

## Perfil y onboarding

- El layout de `(app)` pide `GET /me` en el servidor (`getCurrentProfile`, deduplicado con `cache()` y tipado directo desde `schema.d.ts`) y pasa el perfil a `ProfileProvider`; se lee con `useProfile()`.
- Si la API responde `ONBOARDING_REQUIRED`, el layout manda a `/bienvenida`. Quien ya tiene perfil y entra a `/bienvenida` vuelve a `/`.
- En `/bienvenida`, primero se validan `username` y `displayName`; solo si pasan se procesa y sube la foto con `uploadPreparedAvatar` (`POST /me/avatar-upload` + `uploadFileToSignedUrl`), y luego `POST /me` crea el perfil con `avatarPath`.
- La disponibilidad del nombre de usuario se revisa con un debounce en `useUsernameAvailability` (con manejo de fallo de red).
- Los errores de la API se leen por `code` tipado desde OpenAPI (`ApiErrorCode` en `lib/api/errors.ts`) y se traducen en la feature; nunca se muestra el `message` del backend.

## Variables de entorno

`frontend/.env.local` o `frontend/.env` (no se suben; plantilla en `.env.example`):

```
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_<key>
NEXT_PUBLIC_SITE_URL=http://localhost:3000
API_URL=http://localhost:4000/api/v1
```

`API_URL` es solo del servidor. Las rutas de `openapi.json` ya incluyen `/api/v1`, así que el cliente usa el origen de `API_URL` como `baseUrl`.
