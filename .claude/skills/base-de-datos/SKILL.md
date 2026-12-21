---
name: base-de-datos
description: Cómo está modelada y cómo se modifica la base de datos de Dandays (PostgreSQL en Supabase vía Prisma). Úsala antes de crear o cambiar tablas, columnas, relaciones, migraciones, repositorios o límites de planes, y para entender cómo se relacionan cuentas, personas, carpetas, recuerdos y permisos.
---

# Base de datos

## Fuentes de verdad

- `docs/MODELO_DATOS.md`: diagrama y explicación de cada tabla.
- `docs/DOMINIO.md`: reglas de negocio que el modelo debe respetar.
- `backend/prisma/schema.prisma`: el schema real. Si difiere de los documentos, gana el schema y los documentos se actualizan en el mismo cambio.

## Ideas clave del modelo

- **Todo el contenido pertenece a una cuenta**, nunca directo a un usuario. Hoy cada cuenta es personal (un usuario, rol `owner`).
- **Persona ≠ usuario.** Una persona es el registro que una cuenta hace de alguien (apodo, foto, parentesco, etiquetas, `life_status` con default `unknown`, `phone` y `email` opcionales y privados de la cuenta). Puede vincularse a un usuario real (`linked_user_id`) cuando este acepta una solicitud de vínculo (`person_link_requests`). Al aceptar, quien acepta elige si vincula a una persona sin cuenta que ya tenía o si crea una persona nueva ya vinculada (o confirma si ya la tenía vinculada).
- **Los permisos se dan a personas o etiquetas**, sobre carpetas o recuerdos. Vincularse no da acceso a nada; solo los `access_grants` dan acceso.
- **Herencia**: los permisos de carpeta se heredan y siempre son nivel `comment`. `contribute` solo se da directo en un recuerdo. `inherits_access = false` corta la herencia.
- **Almacenamiento**: no hay contador; se calcula sumando `media.size_bytes` (status `ready` y `pending`) de los recuerdos de cada cuenta. Siempre se cobra a la cuenta dueña del recuerdo.
- **Planes**: `plans` + `plan_limits` + `plan_features`. Una suscripción cubre una o varias cuentas. No existe "ilimitado": un límite sin fila vale 0.
- **Misma cuenta**: `access_grants`, `person_tags` y `person_link_requests` llevan cuenta y llaves compuestas `(x_id, account_id)`, declaradas en Prisma, para que nadie use carpetas, recuerdos, personas o etiquetas de otra cuenta. La carpeta padre y la carpeta de un recuerdo también se amarran a la misma cuenta así. Ver "Restricciones en la base" en `docs/MODELO_DATOS.md`.
- **Notificaciones globales (`notifications`):** un único buzón por **usuario** (`user_id`, `type`, `payload JSONB`, `read_at`), desacoplado de las tablas de origen. Nunca guarda URLs ni texto congelado; solo IDs mínimos que se hidratan en vivo al leer.

## Convenciones

- Modelos de Prisma en PascalCase y singular; tablas en snake_case y plural con `@@map`; columnas en snake_case con `@map`.
- Ids `uuid`. El id de `users` es el mismo de Supabase Auth.
- Toda tabla lleva `created_at`; las que se editan llevan además `updated_at`. Ojo: `updated_at` lo pone Prisma (`@updatedAt`), no la base; si editas una fila desde el editor de tablas de Supabase, `updated_at` **no** cambia.
- Tamaños y cantidades grandes en `BigInt`.
- Valores cerrados como `enum` de Prisma.
- Relaciones "uno de dos" (por ejemplo `folder_id` o `memory_id` en `access_grants`) se garantizan con un `CHECK` en la migración SQL.
- Índice en toda llave foránea que se use para filtrar.
- **Toda tabla nueva lleva RLS activado y sin políticas** (`ALTER TABLE "<tabla>" ENABLE ROW LEVEL SECURITY;` en su migración). Supabase expone el esquema `public` por su API con la llave pública; sin RLS cualquiera podría leer o escribir la tabla. El backend no se ve afectado porque Prisma se conecta con el usuario dueño, que no está sujeto a RLS.

## Columna real o JSONB

- **Columna real** si se filtra, ordena, valida o se relaciona (cumpleaños, teléfono, parentesco).
- **JSONB** (`extra`) solo para datos libres que se muestran pero no se consultan.
- Ante la duda, columna real: es más fácil de validar y migrar.

## Dónde se usa Prisma

- Solo en `src/infra/` y en `src/modules/<modulo>/repositories/`. El linter lo prohíbe en services, controllers, interfaces de repositorio (`<modulo>.repository.ts`), routes y schemas.
- Los services hablan con interfaces de repositorio y reciben tipos de dominio, nunca tipos generados de Prisma.

## Receta: agregar un campo (ejemplo: cumpleaños de una persona)

1. Agregar la columna en `schema.prisma`. Si ya hay datos, opcional (`DateTime?`) o con valor por defecto.
2. Guardar una copia previa de `schema.prisma` en el scratchpad y generar el SQL **offline** (sin conectar a la base) con `npx prisma migrate diff --from-schema <copia previa> --to-schema prisma/schema.prisma --script`.
3. Guardar el SQL en `prisma/migrations/<n>_<nombre>/migration.sql`, agregar a mano lo que Prisma no expresa (`CHECK`, guardas contra filas existentes, únicos parciales, RLS) y revisar el resultado.
4. Correr `npx prisma validate`, `npx prisma format --check` y `npx prisma generate`. El usuario aplica la migración con `npx prisma migrate deploy`.
5. Actualizar el tipo de dominio y el mapeo en el repositorio.
6. Actualizar los schemas Zod del módulo (entrada y salida).
7. Regenerar el contrato: `npm run openapi:generate` (y `npm run api:types` en `frontend/`).
8. Actualizar `docs/MODELO_DATOS.md` y, si cambia una regla, `docs/DOMINIO.md`.

## Receta: agregar un límite de plan (ejemplo: minutos de IA)

1. Agregar la clave en `LIMIT_KEYS` de `src/shared/entitlements/entitlement-keys.ts`.
2. Agregar su mensaje para el usuario en `PLAN_LIMIT_MESSAGES` de `src/shared/errors/error-catalog.ts` (el compilador lo exige).
3. Insertar las filas en `plan_limits` para **cada** plan, con una migración de datos. No hay "ilimitado": un plan sin fila tiene límite 0.
4. Implementar cómo se mide el uso de ese límite, **por cuenta**, en `getUsage(accountId, limit)` del proveedor de entitlements.
5. En el service que consume el recurso, llamar `plan.assertWithin(cuentaDueña, '<clave>', cantidadNueva)` antes de crear o reservar. No es un guard: solo el service sabe cuál es la cuenta dueña y cuánto se va a consumir.
6. Mostrarlo en Membresía (`/cuenta/membresia`, tableros `Membresia*` del lienzo Design): una fila más en «Lo que incluye tu plan» y en el comparador de planes, con su texto y su formato (GB, minutos, cuentas). Si el límite se comparte en el plan Familiar, su uso se suma entre todas las cuentas de la suscripción, como el espacio.

## Receta: agregar un nuevo tipo de notificación (ejemplo: `memory_shared`)

`notifications` es una tabla global por usuario. Solo agregar un valor nuevo al enum cuando su módulo exista (en PostgreSQL `ALTER TYPE ... ADD VALUE` no se puede deshacer).

1. **Base de datos (migración offline):** agregar el nuevo valor al enum `NotificationType` en `schema.prisma`, generar la migración offline con `prisma migrate diff` (produces `ALTER TYPE "notification_type" ADD VALUE '<nuevo_tipo>';` — no usar el valor nuevo en `INSERT`/`UPDATE` dentro de la misma migración), validar con `prisma validate` y actualizar `docs/MODELO_DATOS.md`.
2. **Payload mínimo en JSONB:** guardar solo `actorUserId` y los IDs del recurso (ej. `{ actorUserId, memoryId }`), **nunca** URLs ni nombres/títulos copiados. Validarlo con un union discriminado en Zod al escribir y al leer en el módulo `notifications`.
3. **Hidratación y seguridad al leer:** al responder `GET /notifications`, hidratar `actor` (con avatares firmados en lote) y el recurso destino en vivo. **Si el recurso requiere permiso** (ej. un recuerdo o carpeta compartida), verificar que el usuario siga teniendo acceso vigente; si el recurso fue borrado o se revocó el permiso, devolver un estado «no disponible» sin filtrar título ni datos.
4. **Publicación desde el módulo dueño:** inyectar `NotificationsPublisher` en el service del módulo emisor y publicar el aviso tras persistir la acción. Para eventos que pueden dispararse en ráfaga (p. ej. subir 10 fotos a un recuerdo), agrupar en un solo aviso por lote o actualizar el aviso no leído reciente de ese recurso en lugar de crear N notificaciones.
5. **Frontend (`features/notifications`):** mapear el nuevo `target.kind` a su texto en español y ruta destino (`/recuerdos/[memoryId]`).

## Migraciones: reglas

- Nunca editar una migración ya aplicada; se crea otra.
- Las llaves foráneas compuestas se declaran **en Prisma**, también en relaciones opcionales (Prisma 7 acepta, por ejemplo, `parent Folder? @relation(fields: [parentId, accountId], references: [id, accountId])`). No se escriben a mano.
- Solo lo que Prisma no expresa (CHECK, índices únicos parciales, RLS) se agrega a mano en el SQL de la migración. Prisma no las conoce: en **cada** migración nueva, revisar que el SQL generado no incluya un `DROP INDEX` o `DROP CONSTRAINT` sobre ellas antes de aplicarla.
- Los agentes **nunca** se conectan a la base ni corren `migrate dev` / `migrate deploy` ni leen `.env`. Siempre se generan migraciones offline con `prisma migrate diff --from-schema ... --to-schema prisma/schema.prisma --script`, y el usuario las aplica con `npx prisma migrate deploy` (tanto en pruebas como en producción).
- Cambios destructivos (borrar o renombrar columnas con datos) se hacen en dos pasos: agregar lo nuevo y migrar datos; borrar lo viejo en otra migración.
