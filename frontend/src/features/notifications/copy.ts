export const notificationsCopy = {
  meta: {
    title: 'Avisos',
  },
  latest: {
    title: 'Lo nuevo contigo',
    seeAll: 'Ver todos los avisos',
    empty: 'Estás al día. Aquí verás solicitudes, cosas que te compartan y comentarios.',
    loadError: 'No pudimos cargar tus avisos.',
    retry: 'Reintentar',
  },
  bell: {
    label: (unreadCount: number) =>
      unreadCount === 0
        ? 'Avisos'
        : unreadCount === 1
          ? 'Avisos, 1 sin leer'
          : `Avisos, ${String(unreadCount)} sin leer`,
    badge: (unreadCount: number) => (unreadCount > 9 ? '9+' : String(unreadCount)),
  },
  header: {
    title: 'Avisos',
    markAllRead: 'Marcar todo como leído',
    viewAll: 'Ver todos los avisos',
  },
  filters: {
    all: 'Todos',
    unread: (count: number) => (count > 0 ? `Sin leer · ${String(count)}` : 'Sin leer'),
    requests: (count: number) => (count > 0 ? `Solicitudes · ${String(count)}` : 'Solicitudes'),
    sent: (count: number) => (count > 0 ? `Enviadas · ${String(count)}` : 'Enviadas'),
  },
  groups: {
    today: 'Hoy',
    this_week: 'Esta semana',
    earlier: 'Antes',
  },
  items: {
    someone: 'Alguien',
    invitationReceivedWithLabel: (label: string) =>
      ` te agregó a sus personas como «${label}» y quiere conectar contigo.`,
    invitationReceivedPlain: ' quiere conectar contigo.',
    invitationAcceptedWithName: (name: string) =>
      ` aceptó conectar contigo. Ahora está vinculada a «${name}».`,
    invitationAcceptedPlain: ' aceptó conectar contigo.',
    folderSharedWithName: (name: string) => ` te compartió la rama «${name}».`,
    memorySharedWithTitle: (title: string) => ` te compartió el recuerdo «${title}».`,
    memoryCollabWithTitle: (title: string) => ` te invitó a colaborar en «${title}».`,
    mediaAddedWithTitle: (media: string, title: string) => ` agregó ${media} a «${title}».`,
    commentedMemory: (title: string) => ` comentó en «${title}».`,
    commentedMedia: (mediaLabel: string, title: string) =>
      ` comentó en ${mediaLabel} de «${title}».`,
    likedMemory: (title: string) => ` le dio me gusta a «${title}».`,
    likedMedia: (mediaLabel: string, title: string) =>
      ` le dio me gusta a ${mediaLabel} de «${title}».`,
    reactionEmojis: {
      like: '👍',
      love: '❤️',
      haha: '😂',
      sad: '😢',
      wow: '😮',
    },
    reactionMediaLabel: {
      photo: 'tu foto',
      video: 'tu video',
      audio: 'tu audio',
    },
    reactedSingleMemory: (emoji: string, title: string) => ` reaccionó con ${emoji} a «${title}».`,
    reactedSingleMedia: (emoji: string, mediaLabel: string, title: string) =>
      ` reaccionó con ${emoji} a ${mediaLabel} en «${title}».`,
    reactedGroupedMemory: (others: number, emoji: string, title: string) =>
      ` y ${String(others)} ${others === 1 ? 'persona más' : 'personas más'} reaccionaron con ${emoji} a «${title}».`,
    reactedGroupedMedia: (others: number, emoji: string, mediaLabel: string, title: string) =>
      ` y ${String(others)} ${others === 1 ? 'persona más' : 'personas más'} reaccionaron con ${emoji} a ${mediaLabel} en «${title}».`,
    activityMediaLabel: {
      photo: 'una foto',
      video: 'un video',
      audio: 'un audio',
    },
    familyInvitationReceived: (planName: string) =>
      ` te invitó a su plan ${planName}. Compartirían el espacio y cada quien conserva su cuenta.`,
    familyInvitationAccepted: ' aceptó tu invitación y ya está en tu plan Familiar.',
    familyMemberLeft: ' salió de tu plan Familiar. Su lugar quedó libre.',
    familyMemberRemoved:
      ' te quitó de su plan Familiar. Pasaste al plan Gratis; tus recuerdos siguen aquí.',
    billingPaymentFailed: (planName: string) =>
      `No pudimos cobrar tu plan ${planName}. Actualiza tu tarjeta para no perderlo.`,
    billingSubscriptionStarted: (planName: string) => `Tu plan ${planName} ya está activo.`,
    billingSubscriptionCancelScheduled: (planName: string) =>
      `Tu plan ${planName} se cancelará al final del periodo.`,
    billingSubscriptionEnded: (planName: string) =>
      `Tu plan ${planName} terminó y volviste al plan Gratis.`,
    mediaUnits: {
      photo: ['una foto', 'fotos'],
      video: ['un video', 'videos'],
      audio: ['un audio', 'audios'],
    },
    mediaJoiner: ' y ',
    mediaFallback: 'contenido',
    targetUnavailable: ' compartió algo contigo, pero ya no está disponible.',
    accept: 'Aceptar',
    decline: 'Rechazar',
    declineConfirmPrompt: '¿Rechazar?',
    declineConfirmYes: 'Sí',
    declineConfirmNo: 'No',
    statusAccepted: 'Ya aceptaste',
    statusDeclined: 'Rechazaste',
    statusCanceled: 'Solicitud cancelada',
    loadMore: 'Ver más avisos',
  },
  states: {
    loading: 'Cargando avisos…',
    emptyAllTitle: 'Aún no tienes avisos',
    emptyAllText: 'Aquí verás tus solicitudes de conexión y novedades de tu gente.',
    emptyUnreadTitle: 'Estás al día',
    emptyUnreadText: 'No tienes avisos sin leer en este momento.',
    emptyRequestsTitle: 'No tienes solicitudes pendientes',
    emptyRequestsText: 'Cuando alguien quiera conectar contigo, aparecerá aquí.',
    popoverEmptyTitle: 'Estás al día',
    popoverEmptyText: 'No tienes avisos sin leer. Revisa todos en «Ver todos los avisos».',
    errorTitle: 'No pudimos cargar tus avisos',
    errorText: 'Revisa tu conexión e inténtalo de nuevo.',
    retry: 'Reintentar',
  },
  toasts: {
    declined: 'Solicitud rechazada.',
    notPending: 'Esta solicitud ya no está disponible.',
    familyAccepted: 'Ya estás en el plan Familiar.',
    familyDeclined: 'Rechazaste la invitación.',
    familyNotPending: 'Esta invitación ya no está disponible.',
    familyBlockedPaidPlan: 'Primero cancela tu plan actual desde Membresía para aceptar.',
    familyBlockedOtherFamily: 'Primero sal de tu plan Familiar actual desde Membresía.',
    actionError: 'No pudimos completar esta acción. Intenta de nuevo.',
  },
  sent: {
    linkRequestsTitle: (count: number) => `Solicitudes de vínculo · ${String(count)}`,
    emailInvitationsTitle: (count: number) => `Invitaciones por correo · ${String(count)}`,
    linkRequestSubtitle: (nickname: string, relativeTime: string) =>
      `Para vincular con tu registro «${nickname}» · ${relativeTime}`,
    linkRequestSubtitleFallback: (relativeTime: string) => `Solicitud enviada · ${relativeTime}`,
    pendingBadge: 'Pendiente',
    cancelAction: 'Cancelar',
    emailFallbackLabel: 'Invitación por correo',
    emailInvitationSubtitle: (nickname: string, relativeTime: string) =>
      `Invitación para «${nickname}» · ${relativeTime}`,
    emailInvitationSubtitleFallback: (relativeTime: string) => `Enviada · ${relativeTime}`,
    resendAction: 'Reenviar',
    loadMore: 'Ver más',
    privacyFootnote:
      'Por privacidad no te avisamos cuando alguien crea su cuenta con tu invitación. Cuando la tenga, búscala por su @usuario para vincularla.',
    cancelLinkTitle: (username: string) => `¿Cancelar la solicitud a @${username}?`,
    cancelLinkDescriptionWithPerson: (displayName: string, nickname: string) =>
      `${displayName} ya no la verá en sus avisos y tu registro «${nickname}» vuelve a quedar sin cuenta. Puedes enviarla otra vez después.`,
    cancelLinkDescriptionPlain: (displayName: string) =>
      `${displayName} ya no la verá en sus avisos. Puedes enviarla otra vez después.`,
    cancelLinkConfirm: 'Cancelar solicitud',
    cancelDialogBack: 'Volver',
    dismissEmailTitle: '¿Quitar esta invitación?',
    dismissEmailDescription:
      'Dejará de aparecer en «Enviadas» y no podrás reenviarla desde aquí. El correo que ya le llegó no se puede borrar.',
    dismissEmailConfirm: 'Quitar invitación',
    resendModalTitleWithPerson: (nickname: string) => `Reenviar a «${nickname}»`,
    resendModalTitlePlain: 'Reenviar invitación',
    resendModalDescription:
      'Por privacidad no guardamos el correo completo. Escríbelo otra vez para confirmar.',
    resendModalEmailLabelWithPerson: (nickname: string) => `Correo de ${nickname}`,
    resendModalEmailLabelPlain: 'Correo de la persona',
    resendModalEmailPlaceholder: 'nombre@correo.com',
    resendModalHint: (hint: string) => `Debe coincidir con ${hint}`,
    resendModalSubmit: 'Reenviar',
    resendModalCancel: 'Cancelar',
    resendModalClose: 'Cerrar',
    loading: 'Cargando invitaciones enviadas…',
    emptyTitle: 'No tienes invitaciones pendientes enviadas',
    emptyText: 'Aquí verás las solicitudes de vínculo y las invitaciones por correo que mandes.',
    emptyCta: 'Ir a Personas',
    errorTitle: 'No pudimos cargar tus enviadas',
    errorText: 'Revisa tu conexión e inténtalo de nuevo.',
    retry: 'Reintentar',
    linkCanceledToast: 'Solicitud cancelada.',
    emailDismissedToast: 'Invitación quitada de Enviadas.',
    emailResentToast: 'Si aún no tiene cuenta, le reenviamos la invitación.',
    emailInvalidError: 'Escribe un correo válido.',
    emailMismatchError: 'No coincide con el correo invitado.',
    limitReachedError:
      'Alcanzaste el límite diario de invitaciones por correo. Intenta de nuevo más tarde.',
    emailDeliveryFailedError:
      'No pudimos enviar el correo en este momento. Intenta de nuevo más tarde.',
    emailNotFoundError: 'Esta invitación ya no está disponible.',
    resendUnlockToday: (time: string) => `Podrás reenviar hoy a las ${time}`,
    resendUnlockTomorrow: (time: string) => `Podrás reenviar mañana a las ${time}`,
    resendUnlockDate: (date: string, time: string) => `Podrás reenviar el ${date} a las ${time}`,
    resendUnlockFallback: 'Podrás reenviar más tarde',
  },
} as const
