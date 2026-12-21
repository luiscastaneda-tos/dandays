# Dominio

Conceptos del negocio y sus reglas confirmadas. Lo que aún no está decidido vive en los pendientes.

## Glosario

| Concepto | Qué es |
|----------|--------|
| **Carpeta** (rama) | Contenedor jerárquico de recuerdos y otras carpetas. Ej.: Futbol › Familia › Águilas Rojas. |
| **Recuerdo** | Similar a un post o evento: tiene fotos, audios o videos, y en él se comenta y reacciona. |
| **Aportación** | Foto, audio o video que alguien sube a un recuerdo. |
| **Persona** | Alguien que el usuario registra para sus recuerdos (apodo, parentesco, etiquetas, foto de perfil, estado vital, teléfono o WhatsApp y correo). **No necesita cuenta.** Estado vital, teléfono y correo son privados de la cuenta: nunca se muestran a otra cuenta ni al usuario vinculado y no se usan para enviar correos. Las personas con estado «Falleció» no aparecen en «Próximos cumpleaños». |
| **Etiqueta** | Clasificación de mi relación con una persona (amigo, futbol, fes aragon). Una persona puede tener varias. |
| **Mención** | Indicar qué personas aparecen en una aportación. **No da acceso.** |
| **Cuenta** | Dueña del contenido. Hoy solo existe la personal (un usuario, rol owner); la empresarial con varios administradores llegará después. |
| **Solicitud de vínculo** | Solicitud dentro de la app (`person_link_requests`) para conectar una de mis personas con la cuenta de un usuario de Dandays. No vence; se acepta, rechaza o cancela. |
| **Invitación por correo** | Correo externo (`email_invitations`) que invita a alguien sin cuenta a registrarse en Dandays. No vincula ni expone información de nadie. |

## Permisos de acceso

- Los permisos se dan sobre carpetas o recuerdos, a personas o a etiquetas de la propia cuenta.
- **Nadie puede usar personas ni etiquetas de otra cuenta**: un permiso y una etiqueta asignada solo combinan elementos de la misma cuenta (lo garantiza la base). Las menciones de un recuerdo usan solo personas de la cuenta dueña del recuerdo (lo valida el service).
- **Herencia**: un permiso en una carpeta aplica a todo lo que contiene.
- **Dejar de heredar**: una carpeta puede ignorar los permisos de sus carpetas padre.
- **Permiso directo**: se puede dar acceso a una carpeta o recuerdo aunque no se tenga acceso a las carpetas de arriba.
- **Mover** una carpeta cambia sus permisos heredados según el nuevo lugar. Está prohibido mover una carpeta dentro de sí misma o de cualquiera de sus subcarpetas (lo valida el service).
- Niveles: **comentar** (ver, comentar y reaccionar) y **colaborar** (además subir fotos, audios o videos).
- Lo heredado por carpetas siempre es **comentar**.
- **Colaborar** solo se da directo en un recuerdo, a una o varias personas (cada una con su propio permiso) y nunca a etiquetas. Se otorga directo al guardar en Compartir y la persona recibe un aviso dentro de la app (`memory_collaboration_invited`), sin paso previo de aceptación.
- Administrar es exclusivo de la cuenta dueña. A futuro una cuenta podrá tener varios administradores.
- No hay reglas de denegación por ahora.

## Aportaciones

- Lo que se sube a un recuerdo queda como versión definitiva: **quien lo subió no puede borrarlo**; solo el dueño del recuerdo o quien tenga nivel de administración.
- **El almacenamiento siempre se cobra a la cuenta dueña del recuerdo**, aunque suba otra persona.
- **Comentarios:** no se editan una vez publicados. Solo puede borrarlos quien los escribió o la cuenta dueña del recuerdo.

## Personas y cuentas

- Una persona es mi registro de alguien, con mi apodo y mi foto. Otro usuario puede tener su propio registro de la misma persona, con otro apodo y otra foto.
- **Identidad personalizada por quien mira:** en toda la app (recuerdos, aportaciones, comentarios, me gusta, compartidos y avisos de compartido), cada usuario ve a los demás con el apodo y la foto que él mismo les puso en su lista de Personas; si no les puso apodo o foto (o no los tiene en sus Personas), cae automáticamente a su perfil público (`users`). Nunca se filtran apodos ni fotos privadas de un usuario a otro.
- **Unirse y vincular son dos procesos totalmente independientes:**
  1. Si la persona no tiene cuenta, se le envía una **invitación por correo** (`email_invitations`) para que cree su cuenta. Si ese correo ya tiene cuenta, no se envía correo y la respuesta es siempre neutra (nunca revela si existe). No se guarda el correo en texto claro (solo un hash para anti-spam) ni se avisa automáticamente cuando se registre.
  2. Ya con cuenta, se le envía una **solicitud de vínculo** dentro de la app (`person_link_requests`) buscando su `@usuario` o nombre.
- **Ciclo de vida de las solicitudes de vínculo:**
  - **Sin vencimiento:** una solicitud queda `pending` hasta que el destinatario la acepta o rechaza, o el remitente la **cancela** (por ejemplo si se equivocó de persona o de usuario) o elimina el registro.
  - **Solo una pendiente a la vez:** no se puede mandar otra solicitud sobre la misma persona ni hacia el mismo usuario mientras haya una pendiente. Si la otra persona ya te envió una solicitud (cruce), al buscarla ves su solicitud para aceptarla o rechazarla en lugar de enviar otra.
  - **Rechazo silencioso y reenvío inmediato:** rechazar no avisa a quien envió la solicitud; el perfil vuelve a «Sin cuenta» y se puede volver a enviar sin cooldown (con un tope de 3 envíos al mismo usuario en 24 h para evitar acoso, sin límite diario global por cuenta).
- **Elección al aceptar una solicitud de vínculo:** al aceptar, quien recibe elige entre **vincular esa cuenta a una de sus personas sin cuenta** (conservando apodo, foto, etiquetas y recuerdos) o **crear una persona nueva** ya vinculada (con apodo y parentesco opcionales). Si ya tenía una persona vinculada a ese usuario, solo confirma sin duplicarla.
- **El apodo es obligatorio si la persona no está vinculada.** Si está vinculada, apodo y foto son opcionales y sin ellos se muestran el nombre y la foto de su perfil.
- Vincular no da acceso al contenido de nadie, en ninguna dirección. Solo los permisos dan acceso, y se dan a mis personas o etiquetas.
- Al borrar una persona vinculada, el borrado es solo en tu cuenta: la otra persona conserva su registro hacia ti, pero pierde acceso a lo que tú le compartiste (y la arista desaparece de la vista de red por intersección).
- No existe invitación de amistad: la solicitud de vínculo cumple ese papel.
- Las menciones no requieren aceptación, no dan acceso y no le aparecen a la persona. El acceso solo existe si se lo doy.
- Al mencionar, el frontend puede sugerir invitarla a colaborar en ese recuerdo.

## Notificaciones

- Tabla global por **usuario** (`notifications`), nunca por cuenta ni acoplada a un solo módulo.
- Solo dentro de la app. El único correo que envía Dandays es la invitación a unirse (`email_invitations`); el correo de contacto de una Persona es un dato privado de la cuenta y nunca se usa para enviar nada.
- La campana (desplegable) muestra solo los avisos no leídos; `/avisos` muestra todos.
- El frontend consulta el conteo de no leídos cada 5 minutos y al volver a la pestaña.

## Membresías

- Planes base en la base de datos (`plans` + `plan_limits` + `plan_features`, editables sin cambiar código): Gratis (1 GB, 1 cuenta, nunca cobra ni tiene complementos), Personal (20 GB, 1 cuenta, `storage_addons`), Familiar (100 GB compartidos, hasta 4 cuentas, `storage_addons`).
- **Complementos de espacio extra (`addons`):** bloques configurables en la base (inicialmente +20 GB, +50 GB y +100 GB) disponibles solo en planes con la funcionalidad `storage_addons` (Personal y Familiar). Se acumulan por `quantity` y suman directo al límite efectivo (`plan_limits.value + Σ(addons.value × quantity)`). Retirar un bloque (`active = false`) no afecta a quienes ya lo tienen.
- **No existe "ilimitado"**: todo plan tiene un número para cada límite. Si un plan no define un límite, vale 0.
- Los límites se revisan siempre contra la **cuenta dueña** del recurso (por ejemplo, la dueña del recuerdo al que se sube un archivo), no contra quien hace la acción.
- **Almacenamiento usado** = suma de los archivos `ready` y `pending` de los recuerdos de **todas las cuentas cubiertas por la misma suscripción** (bolsa compartida en el plan Familiar; en planes de 1 cuenta coincide con el uso de esa cuenta). Las subidas pendientes cuentan para que no se pueda rebasar el límite iniciando varias a la vez. Las **fotos de perfil** (tanto del usuario como de las personas de su cuenta) **no cuentan** contra el almacenamiento del plan.
- **Plan Familiar e invitaciones in-app (`family_invitations`):**
  - Cada integrante conserva su cuenta, su usuario y sus recuerdos privados; solo ven cuánto espacio usa cada integrante, nunca su contenido.
  - Solo quien administra (`owner_account_id`) invita, quita integrantes, contrata o cancela.
  - Las invitaciones se envían únicamente dentro de la app eligiendo a una persona vinculada con cuenta (sin correo), no vencen, apartan un lugar mientras están `pending` y se pueden cancelar. Rechazar es silencioso.
  - Quien ya administra un plan de pago propio no puede aceptar hasta cancelar el suyo (`HAS_PAID_PLAN`); quien ya está en otro plan Familiar debe salir primero (`ALREADY_IN_ANOTHER_FAMILY`).
  - Al salir o ser quitado, la cuenta vuelve a Gratis conservando todos sus recuerdos; si excede 1 GB solo se bloquean nuevas subidas hasta liberar espacio o mejorar de plan.
- **Cancelación y cambios a la baja (Stripe):** se puede cancelar o bajar de plan en cualquier momento (`cancel_at_period_end = true`), pero el plan/espacio sigue activo hasta la fecha de corte (`current_period_end`). Al corte pasa a Gratis, las demás cuentas de Familiar vuelven a Gratis sin borrar nada y se cancelan las invitaciones familiares pendientes.
- **Pasarela de pagos (Stripe detrás de `PaymentGateway`):** los cambios de plan, complementos y cobros se sincronizan exclusivamente desde webhooks firmados de Stripe (con idempotencia transaccional en `stripe_events`). Los intervalos disponibles (Mensual, Anual o ambos) se controlan directo desde las filas activas de `prices` sin tocar código.
