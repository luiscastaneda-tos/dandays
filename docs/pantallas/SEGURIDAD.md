# Pantalla · Cuenta y seguridad

Guía para `features/account/` (o `features/auth/` si se prefiere junto al resto de Supabase Auth). Antes de tocar código, lee:
- `docs/FRONTEND.md`: reglas, reducers en `*.reducer.ts` y catálogo de componentes.
- El lienzo Design (https://claude.ai/artifact/XnWLsiA3RgE2ngLdHZhCyh), tableros:
  - `Seguridad` ("Cuenta y seguridad · escritorio");
  - `M-Seguridad` ("Cuenta y seguridad · celular");
  - `Seguridad-Dialogos` ("Cuenta y seguridad · contraseña y sesiones");
  - `Seguridad-Borrar` ("Borrar cuenta · diseño para después").

Estado: **implementado** en `frontend/src/features/account/` y `app/(app)/cuenta/seguridad/page.tsx`.
- **Verificación de contraseña actual:** se realiza con un cliente efímero sin persistencia (`createEphemeralSupabaseClient()`), para no rotar cookies ni dejar sesiones huérfanas si `updateUser` falla (`same_password` / `weak_password`).
- **«¿No recuerdas la actual?»:** en lugar de redirigir a `/restaurar-contrasena` (que es ruta `guestOnlyRoutes`), envía el correo de recuperación directo al correo de la sesión y muestra confirmación en línea dentro del diálogo.

**No necesita backend nuevo.** Todo se resuelve con Supabase Auth desde el frontend (server actions con el cliente SSR). No hay contrato en `docs/contratos/`.

## Ruta

| URL | Pantalla |
|---|---|
| `/cuenta/seguridad` | Cuenta y seguridad (`routes.accountSecurity`, ya existe) |

Se entra desde el menú de cuenta. En celular, el encabezado es "‹ Cuenta y seguridad" y la flecha regresa al menú de cuenta.

## Escritorio · `Seguridad`

- **Título:** "Cuenta y seguridad".
- **Subtítulo:** "Cómo entras a Dandays y cómo proteges tu cuenta."
- Tarjetas en una columna, en este orden.

### 1. Correo

- "Es con el que entras a Dandays. Nadie más lo ve."
- El correo de la sesión (`user.email`) con la píldora **Confirmado** si `user.email_confirmed_at` tiene valor.
- "Por ahora no se puede cambiar el correo de tu cuenta." Sin botón: el cambio de correo está en `docs/PENDIENTES_POR_APROBAR.md` (requiere *Secure email change* de Supabase).

### 2. Contraseña

- "••••••••" y "Usa una que no uses en otros sitios."
- Botón secundario **Cambiar contraseña**: abre el diálogo de cambio (ver abajo).

### 3. Formas de entrar

- "Puedes entrar con cualquiera de las que tengas activas."
- Filas:

| Forma | Texto | Estado |
|---|---|---|
| Correo y contraseña | el correo | **Activa** si `user.identities` tiene `provider: 'email'` |
| Google | "Entrar con tu cuenta de Google." | **Próximamente** |
| Apple | "Entrar con tu Apple ID." | **Próximamente** |

Cuando se agreguen Google y Apple, el estado sale de `user.identities` y "Próximamente" cambia por "Conectar" / "Activa".

### 4. Sesiones

- **Este dispositivo:** "Chrome en Windows · activa ahora", con la píldora **Aquí estás**.
  - Navegador y sistema se sacan del `User-Agent` de la petición (`headers()` en el servidor), con una función pura en `features/account/device-label.ts` y sus pruebas. Si no se reconoce: "Este navegador".
  - Supabase no expone la lista de sesiones al cliente, por eso solo se muestra la actual.
- **¿Entraste en otro lado y no cerraste?** / "Cierra tu sesión en celulares y computadoras donde hayas entrado, menos en este."
  - Botón **Cerrar las demás** (en celular: "Cerrar las demás sesiones", a todo lo ancho). Abre la confirmación.

### 5. Borrar mi cuenta (tarjeta en rojo)

- "Borrar tu cuenta y tus recuerdos" / "Estamos preparando cómo borrar tu cuenta sin afectar lo que compartiste con otras personas."
- Píldora **Próximamente**, sin acción. El flujo de `Seguridad-Borrar` queda para después (ver al final).

## Celular · `M-Seguridad`

- Mismas tarjetas en una columna, sin título grande (el título va en el encabezado con flecha).
- Los botones de las tarjetas ocupan todo el ancho.
- Los diálogos se abren como hoja inferior (`Dialog` en su variante de celular).

## Diálogo · Cambiar contraseña

- **Título:** "Cambiar contraseña".
- **Intro:** "Al guardarla, cerramos tu sesión en los demás dispositivos."
- **Campos** (reutilizar `PasswordField`, `PasswordRulesChecklist` en `components/molecules/`, `usePasswordRules` en `hooks/` y `newPasswordSchema` en `lib/password-rules.ts`):
  1. "Contraseña actual", con el botón "¿No recuerdas la actual?" que envía el correo de recuperación directo al correo de la sesión y muestra confirmación dentro del diálogo.
  2. "Contraseña nueva", con la lista de reglas: "8 caracteres o más", "Letras y números", "Una mayúscula" (`passwordRules` en `lib/password-rules.ts`, las mismas del registro).
  3. "Repítela", con la ayuda "Escribe otra vez la nueva" y la regla "Coinciden".
- **Botones:** "Cancelar" / "Guardar contraseña". "Guardar" está deshabilitado hasta que la nueva cumple las reglas y coincide.

**Server action `changePasswordAction`** (en `features/account/security-actions.ts`, regresa `ActionResult`):
1. Lee el correo de la sesión. Nunca se recibe del formulario.
2. Verifica la actual con `signInWithPassword({ email, password: actual })`. Si falla: error en el campo "Contraseña actual": "La contraseña actual no es correcta."
3. `updateUser({ password: nueva })`.
   - `same_password` → error en "Contraseña nueva": "Usa una contraseña distinta a la anterior."
   - `weak_password` → el mismo mensaje del registro (`toAuthMessage`).
4. `signOut({ scope: 'others' })`. Si este paso falla, la contraseña ya cambió: se muestra el éxito igual y se registra el error.
5. Valida con el mismo esquema zod del registro antes de llamar a Supabase.

**Éxito:** el diálogo cambia a "Listo, cambiamos tu contraseña" / "Cerramos tu sesión en los demás dispositivos. Aquí sigues dentro." y el botón "Entendido".

**Error de red:** `InlineAlert` dentro del diálogo: "No pudimos cambiar tu contraseña. Inténtalo otra vez." Los campos conservan lo escrito.

## Diálogo · Cerrar las demás sesiones

- **Título:** "¿Cerrar las demás sesiones?"
- **Texto:** "Saldrás de Dandays en todos los celulares y computadoras donde hayas entrado, menos en este. Ahí tendrás que volver a entrar con tu contraseña."
- **Botones:** "Cancelar" / "Cerrar las demás".
- **Acción:** server action `signOutOtherSessions` → `signOut({ scope: 'others' })`.
- **Éxito:** se cierra el diálogo y aparece el toast "Cerramos tu sesión en los demás dispositivos".
- **Error:** `InlineAlert` en el diálogo: "No pudimos cerrar las demás sesiones. Inténtalo otra vez."

## Borrar cuenta · `Seguridad-Borrar` (para después)

Diseño de referencia; **no se implementa** hasta decidir las reglas (`docs/PENDIENTES_POR_APROBAR.md`).

- **Paso 1, "¿Borrar tu cuenta?":**
  - SE BORRA PARA SIEMPRE: ramas, recuerdos y conteo de fotos, videos y audios; personas y etiquetas; tu perfil, y tu usuario queda libre.
  - Y ADEMÁS: quienes tenían acceso lo pierden; lo que otros subieron a tus recuerdos se borra; tus comentarios y fotos en recuerdos de otros se quedan como «Cuenta borrada».
- **Paso 2, "Confirma que eres tú":** escribir el usuario y la contraseña; botón rojo "Borrar mi cuenta".
- Necesitará un endpoint `DELETE /me` y su contrato. No forma parte de este documento.

## Textos (`features/account/copy.ts`, sección `security`)

Todos los textos citados arriba, agrupados por tarjeta y diálogo. Píldoras: "Confirmado", "Activa", "Próximamente", "Aquí estás".

## Accesibilidad

- Cada tarjeta es una `section` con su `h2`.
- Las píldoras de estado son texto, no solo color.
- Los diálogos atrapan el foco y regresan el foco al botón que los abrió.
- Los errores de campo se enlazan con `aria-describedby`; el éxito y los toasts usan `role="status"`.
- La lista de reglas de contraseña se anuncia con `aria-live="polite"`.

## Checklist

- [x] La página es Server Component (`loadSecurityData` en `features/account/queries.ts`): lee usuario, identidades y `User-Agent` en el servidor y redirige si no hay sesión.
- [x] El correo para verificar la contraseña sale de la sesión, nunca del formulario.
- [x] Mismas reglas de contraseña que el registro (un solo `passwordRules` en `lib/password-rules.ts`).
- [x] `device-label.ts` con pruebas (Chrome/Edge/Safari/Firefox en Windows, macOS, iPhone, Android y desconocido).
- [x] Pruebas de la action: actual incorrecta, misma contraseña, débil, éxito, envío directo de recuperación y cierre de las demás sesiones.
- [x] Google, Apple y Borrar cuenta se ven como "Próximamente", sin acción.
