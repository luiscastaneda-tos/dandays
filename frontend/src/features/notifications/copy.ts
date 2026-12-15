export const notificationsCopy = {
  meta: {
    title: 'Avisos',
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
    popoverEmptyText: 'Aquí verás solicitudes y avisos recientes.',
    errorTitle: 'No pudimos cargar tus avisos',
    errorText: 'Revisa tu conexión e inténtalo de nuevo.',
    retry: 'Reintentar',
  },
  toasts: {
    declined: 'Solicitud rechazada.',
    notPending: 'Esta solicitud ya no está disponible.',
    actionError: 'No pudimos completar esta acción. Intenta de nuevo.',
  },
} as const
