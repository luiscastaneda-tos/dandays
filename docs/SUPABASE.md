# Configuración de Supabase

Todo lo que se configura a mano en Supabase y no viaja con las migraciones. Al crear el proyecto de producción, se repite esta lista en orden.

Lo que sí viaja con las migraciones (tablas, restricciones, RLS, planes iniciales) se aplica con `npx prisma migrate deploy` desde `backend/`.

## 1. Base de datos

- [ ] Correr `npx prisma migrate deploy` y luego `npx prisma migrate status` en `backend/` con las variables de producción.

## 2. Auth → URL Configuration

- [ ] **Site URL**: la URL del frontend (en local `http://localhost:3000`).
- [ ] **Redirect URLs**:
  - `<SITE_URL>/auth/confirm**`
  - `<SITE_URL>/auth/callback**`

## 3. Auth → Email Templates

Opcional mientras se usa el correo por defecto de Supabase: `/auth/confirm` acepta el enlace estándar (`?code=`), que funciona si la persona abre el correo en el mismo navegador donde se registró.

Cuando se configure el SMTP propio (Resend), cambiar el enlace de estas plantillas para que funcione desde cualquier dispositivo:

- [ ] **Confirm signup**: `{{ .RedirectTo }}&token_hash={{ .TokenHash }}&type=email`
- [ ] **Reset password**: `{{ .RedirectTo }}&token_hash={{ .TokenHash }}&type=recovery`

## 4. Auth → Providers

- [ ] Google: pendiente. Los botones están deshabilitados en el frontend.
- [ ] Apple: pendiente (requiere cuenta de Apple Developer de pago).

## 5. Storage

- [ ] Bucket **`avatars`**: privado, límite de archivo 5 MB, tipos permitidos `image/jpeg`, `image/png`, `image/webp`.
- [ ] Bucket **`memories`**: privado, límite de archivo 50 MB (compatible con el plan gratuito de Supabase), tipos permitidos:
  - Fotos: `image/jpeg`, `image/png`, `image/webp`, `image/heic` (límite de aplicación v1: 15 MB)
  - Audios: `audio/mpeg`, `audio/mp4`, `audio/x-m4a` (límite de aplicación v1: 25 MB)
  - Videos: `video/mp4`, `video/quicktime` (límite de aplicación v1: 50 MB)

## 6. Variables de entorno

**Backend** (`backend/.env`, en Vercel como variables del proyecto):

| Variable | De dónde sale |
|----------|---------------|
| `DATABASE_URL` | Connect → ORMs, conexión con pooler (puerto 6543) |
| `DIRECT_URL` | Connect → conexión directa (puerto 5432), solo para migraciones |
| `SUPABASE_URL` | Project Settings → API |
| `SUPABASE_SECRET_KEY` | Project Settings → API Keys → secret key. Solo en el backend, nunca en el frontend. |
| `CORS_ORIGINS` | Orígenes permitidos separados por coma (en local `http://localhost:3000`; en producción el dominio del frontend). |
| `EMAIL_HASH_SECRET` | Secreto aleatorio (mín. 32 caracteres) para calcular `HMAC-SHA256` en `users.email_hash` y `email_invitations.to_email_hash`. Preservar este valor al migrar de Supabase a AWS. |
| `RESEND_API_KEY` | API key de Resend para enviar invitaciones por correo (`POST /api/v1/email-invitations`). |
| `EMAIL_FROM` | *(Opcional)* Remitente del correo de invitación. Si se omite, usa `Dandays <onboarding@resend.dev>` para pruebas; en producción poner el dominio verificado (ej. `Dandays <hola@dandays.com>`). |
| `APP_URL` | *(Opcional)* URL pública del frontend usada en el enlace del correo de invitación. Si se omite, usa el primer origen de `CORS_ORIGINS`. |

**Frontend** (`frontend/.env.local` o `frontend/.env`, en Vercel como variables del proyecto):

| Variable | De dónde sale |
|----------|---------------|
| `NEXT_PUBLIC_SUPABASE_URL` | Project Settings → API |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Project Settings → API Keys → publishable key |
| `NEXT_PUBLIC_SITE_URL` | URL del frontend |
| `API_URL` | URL del backend, terminada en `/api/v1` |
