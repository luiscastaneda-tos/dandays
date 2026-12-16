import { formatStorageGb } from '@/lib/format-bytes'
import { formatLongDate } from '@/lib/format-date'

export const membershipCopy = {
  meta: {
    title: 'Membresía · Dandays',
    plansTitle: 'Elige tu plan · Membresía · Dandays',
  },
  header: {
    title: 'Membresía',
    subtitle: 'Tu plan, tu espacio y quién lo comparte contigo.',
    backToProfile: 'Membresía',
    backToMembership: 'Membresía',
  },
  common: {
    comingSoon: 'Próximamente',
    close: 'Cerrar',
    cancel: 'Cancelar',
    understood: 'Entendido',
    betterNot: 'Mejor no',
    retry: 'Reintentar',
    errorTitle: 'No pudimos cargar tu membresía',
    errorDescription: 'Revisa tu conexión e inténtalo otra vez.',
  },
  planCard: {
    eyebrow: 'TU PLAN',
    statusActive: 'Activa',
    statusPastDue: 'Cobro pendiente',
    statusCanceled: 'Se cancela',
    freeLimits: (gb: string) => `${gb} · 1 cuenta`,
    personalLimits: (gb: string) => `${gb} · 1 cuenta`,
    familyLimits: (gb: string, maxAccounts: number) =>
      `${gb} compartidos · hasta ${String(maxAccounts)} cuentas`,
    noExpiry: 'Sin fecha de vencimiento',
    freeNoCost: 'Sin costo y sin fecha de vencimiento',
    renewsOn: (isoDate: string) => `Se renueva el ${formatLongDate(isoDate)}`,
    endsOn: (isoDate: string) => `Termina el ${formatLongDate(isoDate)}. Después pasas a Gratis.`,
    viewPlans: 'Ver planes',
    changePlan: 'Cambiar de plan',
    reactivatePlan: 'Reactivar plan',
    managedByOwner: (ownerName: string) => `${ownerName} administra y paga este plan`,
    memberUsageSummary: (usedBytes: number, limitBytes: number) =>
      `Usas ${formatStorageGb(usedBytes)} de los ${formatStorageGb(limitBytes)} compartidos`,
    leavePlan: 'Salir del plan',
  },
  storage: {
    titleSingle: 'Espacio',
    titleShared: 'Espacio compartido',
    ofTotalRemaining: (limitBytes: number, remainingBytes: number) =>
      `de ${formatStorageGb(limitBytes)} · te quedan ${formatStorageGb(remainingBytes)}`,
    ofTotalOver: (limitBytes: number, overBytes: number) =>
      `de ${formatStorageGb(limitBytes)} · ${formatStorageGb(overBytes)} de más`,
    meterAria: (usedBytes: number, limitBytes: number) =>
      `${formatStorageGb(usedBytes)} de ${formatStorageGb(limitBytes)}`,
    addonSum: (planName: string, planBytes: number, extraBytes: number, totalBytes: number) => ({
      planGb: formatStorageGb(planBytes),
      planLabel: `de tu plan ${planName}`,
      extraGb: formatStorageGb(extraBytes),
      totalGb: formatStorageGb(totalBytes),
    }),
    youSuffix: ' (tú)',
    noteShared:
      'Cuenta lo que cada quien sube a sus recuerdos. Las fotos de perfil no cuentan. Cada quien solo ve cuánto usan los demás, nunca sus recuerdos.',
    noteSingle: 'Cuenta lo que subes a tus recuerdos. Las fotos de perfil no cuentan.',
    almostFullTitle: 'Te queda poco espacio',
    almostFullText: (percent: number, limitBytes: number) =>
      `Usas el ${String(percent)} % de tus ${formatStorageGb(limitBytes)}. Libera espacio o mejora tu plan para seguir subiendo.`,
    overQuotaTitle: 'Ya no puedes subir más',
    overQuotaSingleText: (usedBytes: number, limitBytes: number) =>
      `Usas ${formatStorageGb(usedBytes)} y tu plan incluye ${formatStorageGb(limitBytes)}. Tus recuerdos están a salvo; libera espacio o elige un plan para volver a subir.`,
    overQuotaSharedText: (usedBytes: number, limitBytes: number) =>
      `Usan ${formatStorageGb(usedBytes)} y su plan incluye ${formatStorageGb(limitBytes)}. Nada se borró: liberen espacio o mejoren el plan para volver a subir.`,
  },
  family: {
    title: 'Tu familia',
    subtitle: 'Cada quien tiene su propia cuenta y sus recuerdos privados. Comparten el espacio.',
    inviteButton: 'Invitar',
    seatsLabel: (used: number, max: number) => `${String(used)} de ${String(max)} lugares`,
    ownerBadge: 'Administras y pagas',
    memberSince: (username: string, isoDate: string) =>
      `@${username} · desde el ${formatLongDate(isoDate)}`,
    pendingBadge: 'Invitación pendiente',
    removeButton: 'Quitar',
    cancelInviteButton: 'Cancelar',
    freeSlotLabel: 'Lugar libre',
    fullTitle: 'Tu plan ya está completo',
    fullDescription: (max: number) =>
      `Ya usas tus ${String(max)} lugares. Para invitar a alguien más, primero quita a una persona de tu plan o cancela una invitación pendiente.`,
    inviteModal: {
      title: 'Invita a alguien de tu familia',
      searchPlaceholder: 'Buscar entre tus personas',
      loading: 'Cargando tus personas vinculadas…',
      loadError: 'No pudimos cargar tus personas vinculadas.',
      inPlanStatus: 'Ya está en tu plan',
      invitedStatus: 'Tiene invitación',
      bullets: (limitBytes: number, maxAccounts: number) => [
        'Usará su propia cuenta y sus recuerdos seguirán siendo privados.',
        `Usará los ${formatStorageGb(limitBytes)} que comparten.`,
        `Ocupa 1 de tus ${String(maxAccounts)} lugares mientras la invitación esté pendiente.`,
      ],
      missingTitle: '¿No aparece?',
      missingDescription:
        'Solo puedes invitar a personas con cuenta en Dandays y vinculadas contigo.',
      missingCta: 'Invitarla desde Personas',
      note: 'Le llega un aviso en Dandays para aceptar o rechazar.',
      submitGeneric: 'Invitar',
      submitNamed: (name: string) => `Invitar a ${name}`,
    },
    removeDialog: {
      title: (name: string) => `¿Quitar a ${name} de tu plan?`,
      keepsAccount: 'Conserva su cuenta y todos sus recuerdos.',
      movesToFree: 'Pasa al plan Gratis, con 1 GB.',
      overFreeWarning: (usedBytes: number) =>
        `Usa ${formatStorageGb(usedBytes)}: no podrá subir más hasta liberar espacio o tener un plan.`,
      note: 'Le avisamos que ya no está en tu plan. Su lugar queda libre.',
      confirm: 'Quitar de mi plan',
    },
    leaveDialog: {
      title: (ownerName: string) => `¿Salir del plan Familiar de ${ownerName}?`,
      keepsAccount: 'Conservas tu cuenta y todos tus recuerdos.',
      movesToFree: 'Pasas al plan Gratis, con 1 GB.',
      overFreeWarning: (usedBytes: number) =>
        `Usas ${formatStorageGb(usedBytes)}: no podrás subir más hasta liberar espacio o elegir un plan.`,
      note: 'Le avisamos a quien administra que tu lugar quedó libre.',
      confirm: 'Salir del plan',
    },
  },
  receivedInvitation: {
    eyebrow: 'INVITACIÓN',
    title: (fromName: string, planName: string) => `${fromName} te invitó a su plan ${planName}`,
    bullets: (fromName: string) => [
      'Sigues con tu cuenta y tus recuerdos privados.',
      'Tendrás acceso al espacio compartido del plan.',
      `${fromName} administra y paga el plan. Tú no pagas nada.`,
    ],
    blockedPaidTitle: 'Primero cancela tu plan actual',
    blockedPaidText:
      'Así no pagas dos veces. Cuando tu plan actual termine y vuelvas a Gratis podrás aceptar esta invitación. Tus recuerdos no se pierden.',
    manageBilling: 'Administrar pagos',
    blockedOtherFamilyTitle: 'Primero sal de tu plan Familiar actual',
    blockedOtherFamilyText:
      'Solo puedes formar parte de un plan Familiar a la vez. Sal del actual desde «Tu plan» y vuelve a aceptar esta invitación.',
    accept: 'Aceptar',
    decline: 'Rechazar',
  },
  addons: {
    title: 'Espacio extra',
    subtitle:
      'Suma espacio a tu plan sin cambiarlo. Se cobra junto con tu plan, en el mismo ciclo.',
    addButton: 'Agregar espacio',
    empty: 'Todavía no tienes espacio extra agregado a tu plan.',
    rowName: (name: string, quantity: number) =>
      quantity > 1 ? `${name} de espacio × ${String(quantity)}` : `${name} de espacio`,
    rowSince: (isoDate: string) => `Desde el ${formatLongDate(isoDate)}`,
    rowEndsOn: (isoDate: string) => `Se quita el ${formatLongDate(isoDate)}`,
    cancelingBadge: 'Se quita',
    removeButton: 'Quitar',
    keepButton: 'Mantener',
    freeUpsellTitle: '¿Necesitas más espacio?',
    freeUpsellText:
      'Con Personal tienes 20 GB para ti. Con Familiar, 100 GB para compartir con hasta 3 personas de tu familia, cada quien con su cuenta.',
    addModal: {
      title: 'Agregar espacio',
      subtitle: 'Elige un bloque para sumar a tu plan actual.',
      spaceChangeShared: (fromBytes: number, toBytes: number) =>
        `Tu espacio pasa de ${formatStorageGb(fromBytes)} a ${formatStorageGb(toBytes)}, compartidos con tu familia.`,
      spaceChangeSingle: (fromBytes: number, toBytes: number) =>
        `Tu espacio pasa de ${formatStorageGb(fromBytes)} a ${formatStorageGb(toBytes)}.`,
      previewLoading: 'Calculando el cobro proporcional…',
      previewError: 'No pudimos calcular el cobro. Intenta otra vez.',
      dueTodayLabel: 'Hoy pagas (prorrateo del ciclo actual)',
      nextChargeLabel: (isoDate: string) =>
        `A partir de tu próximo cobro, el ${formatLongDate(isoDate)}`,
      nextChargeFallback: 'A partir de tu próximo cobro',
      cardNote: (brand: string, last4: string) =>
        `Se cobra a tu ${brand} •••• ${last4} · Vía Stripe`,
      cardNoteGeneric: 'Se cobra a tu tarjeta guardada · Vía Stripe',
      payAndAdd: (amountFormatted: string) => `Pagar ${amountFormatted} y agregar`,
      payingLabel: 'Agregando tu espacio…',
      requiresActionTitle: 'Tu banco pide confirmar el pago',
      requiresActionText:
        'Te llevamos a la página segura de Stripe para terminar. No se agrega el espacio hasta que se confirme.',
      confirmPayment: 'Confirmar pago',
      paymentFailedTitle: 'No pudimos cobrar el espacio extra',
      paymentFailedText:
        'Tu tarjeta rechazó el pago. No se agregó nada ni se cobró. Prueba con otra tarjeta.',
      noAddonsAvailable: 'Todavía no hay bloques de espacio configurados para este ciclo.',
    },
    removeDialog: {
      title: (name: string) => `¿Quitar ${name} de espacio?`,
      keepsUntil: (isoDate: string) =>
        `Lo conservas hasta el ${formatLongDate(isoDate)}, que ya pagaste.`,
      keepsUntilFallback: 'Lo conservas hasta terminar tu periodo actual.',
      afterTotal: (nextLimitBytes: number) =>
        `Después tu espacio será de ${formatStorageGb(nextLimitBytes)}.`,
      overLimitWarning: (usedBytes: number) =>
        `Hoy usan ${formatStorageGb(usedBytes)}: al quitarlo no se borra nada, pero no podrán subir más hasta liberar espacio o agregar más.`,
      confirm: 'Quitar al terminar el periodo',
    },
  },
  billing: {
    title: 'Pagos y facturación',
    freeEmpty:
      'Aún no tienes pagos. Cuando elijas un plan, aquí verás cuánto pagas y cuándo es tu próximo cobro.',
    phase1Notice: 'Los pagos llegan pronto. Por ahora tu plan se administra desde Dandays.',
    perMonthSuffix: 'al mes',
    perYearSuffix: 'al año',
    nextChargeLine: (isoDate: string) =>
      `Próximo cobro: ${formatLongDate(isoDate)} · un solo cobro con todo`,
    cardSummary: (brand: string, last4: string, expMonth: number, expYear: number) =>
      `${brand} •••• ${last4} · Vence ${String(expMonth).padStart(2, '0')}/${String(expYear).slice(-2)}`,
    managePortalButton: 'Administrar pagos y facturas',
    portalNote:
      'Cambiar tarjeta, descargar facturas o cancelar se hace en la página segura de Stripe, nuestro procesador de pagos.',
    pastDueTitle: 'No pudimos cobrar tu plan',
    pastDueText: (planName: string) =>
      `Actualiza tu tarjeta para no perder tu plan ${planName}. Tu espacio y tus recuerdos siguen activos mientras tanto.`,
    updateCardButton: 'Actualizar tarjeta',
    opensStripeAria: 'abre Stripe',
  },
  invoices: {
    title: 'Facturas',
    viewAllPortal: 'Ver todas en Stripe',
    downloadPdf: 'PDF',
    statusPaid: 'Pagada',
    statusOpen: 'Pendiente',
    statusFailed: 'Fallida',
  },
  stripeReturn: {
    confirmingTitle: 'Estamos confirmando tu pago…',
    confirmingText: 'Esto tarda unos segundos. No cierres esta página.',
    processingTitle: 'Tu pago se está procesando',
    processingText: 'Te avisamos aquí en cuanto Stripe termine de confirmarlo.',
    canceledTitle: 'No se hizo ningún cobro',
    canceledText: 'Saliste del pago antes de terminar. Tu plan sigue igual.',
    readyToast: (planName: string) => `¡Listo! Ya tienes el plan ${planName}`,
    addonReadyToast: '¡Listo! Agregamos el espacio extra a tu plan',
  },
  includes: {
    title: 'Lo que incluye tu plan',
    compareLink: 'Comparar planes',
    privateMemories: 'Recuerdos privados que solo ven quienes tú elijas',
    storageLine: (planBytes: number, extraBytes: number, shared: boolean) => {
      const total = formatStorageGb(planBytes + extraBytes)
      const sharedPart = shared ? ', compartidos' : ''
      if (extraBytes > 0) {
        return `${total} de espacio · ${formatStorageGb(planBytes)} del plan + ${formatStorageGb(extraBytes)} extra${sharedPart}`
      }
      return `${total} de espacio${sharedPart}`
    },
    accountsLine: (max: number) =>
      max === 1 ? '1 cuenta personal' : `Hasta ${String(max)} cuentas`,
  },
  plans: {
    title: 'Elige tu plan',
    subtitle: 'Puedes cambiarlo cuando quieras. Tus recuerdos nunca se borran al cambiar de plan.',
    intervalLabel: 'Ciclo de facturación',
    monthly: 'Mensual',
    yearly: 'Anual · 2 meses gratis',
    currentPlanBadge: 'Tu plan',
    currentPlanCta: 'Tu plan actual',
    freePrice: '$0',
    freePeriod: 'para siempre',
    perMonth: '/mes',
    perYear: '/año',
    pricePending: 'Precio por definir',
    choosePlan: (name: string) => `Elegir ${name}`,
    changeToPlan: (name: string) => `Cambiar a ${name}`,
    sharedFeatures: [
      'Ramas y recuerdos con fotos, videos y audios',
      'Comparte con quien tú elijas',
    ],
    addonsAvailable: 'Puedes sumar bloques de espacio extra (+20, +50 o +100 GB)',
    faqTitle: 'Antes de cambiar',
    faqs: [
      {
        q: '¿Qué pasa si bajo de plan?',
        a: 'Tus recuerdos nunca se borran. Conservas tu espacio actual hasta tu fecha de corte; después, si usas más del nuevo límite, solo se pausan nuevas subidas hasta liberar espacio o volver a subir.',
      },
      {
        q: '¿Cuándo se cobra?',
        a: 'Puedes cancelar en cualquier momento y sigues con tu plan hasta la fecha de corte. Los bloques de espacio extra se cobran en el mismo ciclo que tu plan.',
      },
      {
        q: '¿Y mi familia?',
        a: 'Si cambias de Familiar a Personal o Gratis, al llegar la fecha de corte las demás cuentas regresan automáticamente a Gratis conservando todos sus recuerdos.',
      },
    ],
    footerNoteStripe: 'El pago se realiza de forma segura a través de Stripe.',
    footerNote: 'Los pagos con Stripe se habilitarán en la siguiente entrega.',
  },
  errors: {
    notOwner: 'Solo quien administra este plan puede hacer eso.',
    personNotLinked: 'Esta persona todavía no tiene una cuenta de Dandays vinculada contigo.',
    alreadyInPlan: 'Esta persona ya forma parte de tu plan.',
    invitationPending: 'Esta persona ya tiene una invitación pendiente a tu plan.',
    invitationNotPending: 'Esta invitación ya no está disponible.',
    hasPaidPlan: 'Primero cancela tu plan de pago actual para no pagar dos veces.',
    alreadyInAnotherFamily: 'Primero sal de tu plan Familiar actual antes de unirte a otro.',
    seatsFull: 'Tu plan ya alcanzó el máximo de lugares disponibles.',
    cannotRemoveOwner: 'Quien administra el plan no puede quitarse ni salir.',
    paymentFailed: 'Tu tarjeta rechazó el pago. No se cobró nada; prueba con otra tarjeta.',
    billingUnavailable: 'Los pagos no están disponibles en este momento. Intenta más tarde.',
    unexpected: 'No pudimos completar esta acción. Intenta de nuevo.',
  },
  toasts: {
    invited: (name: string) => `Invitamos a ${name} a tu plan`,
    accepted: (ownerName: string) => `Ya estás en el plan Familiar de ${ownerName}`,
    declined: 'Rechazaste la invitación',
    canceled: 'Cancelamos la invitación',
    removed: (name: string) => `${name} ya no está en tu plan`,
    left: 'Saliste del plan Familiar',
    addonAddedShared: (name: string) => `Agregamos ${name} a su espacio compartido`,
    addonAddedSingle: (name: string) => `Agregamos ${name} a tu espacio`,
    addonRemovalScheduled: 'El espacio extra se quitará al terminar tu periodo actual',
    addonKept: 'Mantuvimos tu espacio extra en el plan',
  },
} as const
