# Pantalla · Página no encontrada

Guía para el 404 de toda la app. Antes de tocar código, lee `docs/FRONTEND.md` y el lienzo Design, sección "Dandays nuevo · Página no encontrada" (https://claude.ai/artifact/XnWLsiA3RgE2ngLdHZhCyh). Tableros:
- `No-Encontrado`, `M-No-Encontrado`: dentro de la app.
- `No-Encontrado-Publico`, `M-No-Encontrado-Publico`: sin sesión.
- `Entrar-Con-Enlace`: aviso opcional en `/entrar`.

Estado: **implementado**. No requiere backend nuevo.

## Regla principal: un solo texto neutro

La misma pantalla para todos estos casos, **sin decir cuál fue**:
- el enlace está mal escrito o no existe;
- el recuerdo o la rama se borraron;
- el usuario no tiene acceso o se lo quitaron.

El backend ya responde `404 NOT_FOUND` igual para "no existe" y "sin acceso" (el `AccessResolver` devuelve `null` en ambos), así que el frontend no puede ni debe distinguirlos.

**Textos (`lib` o una sección `notFound` en el copy compartido):**
- Título: "No encontramos esta página".
- Texto: "Es posible que el enlace esté roto, que el recuerdo se haya borrado o que ya no tengas acceso."
- Dentro de la app, nota debajo: "Si alguien te compartió el enlace, pídele que lo revise."

Esto **reemplaza** al estado "Sin acceso o borrado" del tablero `Recuerdos-Estados`, que decía "Puede que lo hayan borrado o que ya no lo compartan contigo". Las pantallas de recuerdo, rama, galería y persona deben llamar a `notFound()` cuando su query regresa `not_found`, en lugar de pintar un estado propio.

## Variante dentro de la app · `No-Encontrado`, `M-No-Encontrado`

- Archivo: `app/(app)/not-found.tsx`. Se muestra cuando una ruta dentro de `(app)` llama a `notFound()`, con el menú lateral (escritorio) o la barra inferior (celular) del layout.
- Ninguna sección del menú queda marcada.
- Contenido centrado en el área principal:
  - ícono de brújula en círculo lavanda (`StatusIcon tone="brand"`);
  - título en serif;
  - texto;
  - botones: **"Volver a Hoy"** (principal, a `/`) y **"Ir a Recuerdos"** (secundario, a `/recuerdos`). En celular van uno debajo del otro, a lo ancho;
  - nota.

## Variante sin sesión · `No-Encontrado-Publico`, `M-No-Encontrado-Publico`

- Archivo: `app/not-found.tsx` (raíz). Se muestra para URLs que no existen fuera de `(app)`.
- Fondo canvas, logo arriba a la izquierda y tarjeta centrada con el mismo estilo de las pantallas de correo y enlace vencido (`StatusPanel`):
  - ícono, título y texto;
  - **"Ir a iniciar sesión"** (principal, a `/entrar`);
  - "Crear cuenta" (enlace, a `/crear-cuenta`).
- **Si hay sesión** al caer en el `not-found` raíz (por ejemplo, una URL inventada): la misma tarjeta, pero con los botones "Volver a Hoy" e "Ir a Recuerdos". La sesión se lee en el servidor con el cliente de Supabase.

## Aviso opcional en `/entrar` · `Entrar-Con-Enlace`

Cuando alguien abre el enlace de un recuerdo sin sesión, debe caer en `/entrar?next=/recuerdos/…` y, al entrar, regresar ahí.

**Implementado:** `src/proxy.ts` agrega `?next=` (`pathname + search`, omitiendo `/`) al redirigir a `routes.login`, `loginAction` redirige usando `toSafeRedirectPath(next)` (bloqueando prefijos `/auth/`, `guestOnlyRoutes` y open redirects), y `extractSafeNextPath` valida el aviso lavanda en `/entrar` (excluyendo además `routes.newPassword`).

Recomendación: **sí mostrar el aviso**. Sin él, la persona no sabe por qué cayó en el login en lugar del recuerdo que le compartieron.
- Va entre el título "Entrar" y el formulario, como `InlineAlert` en tono lavanda con ícono de enlace: "Inicia sesión para ver el enlace que abriste. Al entrar te llevamos ahí."
- Solo aparece si `next` pasa `toSafeRedirectPath` (no regresa el valor por defecto).
- No muestra el título del recuerdo ni nada de la URL: sin sesión no se sabe si tiene acceso.

## Zona horaria por cookie

Automática y en segundo plano: no lleva interfaz.

## Técnico

- Las dos variantes responden **HTTP 404** (lo hace Next con `notFound()`) y llevan `robots: noindex`.
- Metadata: título "Página no encontrada".
- Se pueden reutilizar `StatusPanel`, `StatusIcon`, `StatusText` y `ButtonLink`. Agregar un `CompassIcon` a `components/atoms/icons.tsx`.

## Checklist

- [x] `app/(app)/not-found.tsx` con "Volver a Hoy" e "Ir a Recuerdos".
- [x] `app/not-found.tsx` con la variante pública, y con los botones de la app si hay sesión.
- [x] Recuerdo, rama, galería y persona llaman a `notFound()` cuando no existe o no hay acceso; se quita el estado "Sin acceso o borrado".
- [x] `?next=` en `proxy.ts` y en la acción de entrar, con `toSafeRedirectPath`.
- [x] Aviso en `/entrar` cuando llega `?next=` válido.
- [x] Tests: `proxy` agrega `next`, entrar redirige a `next` válido, y el aviso solo aparece con `next` válido.
