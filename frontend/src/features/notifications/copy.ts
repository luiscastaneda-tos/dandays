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
} as const
