export const personsCopy = {
  birthdays: {
    title: 'Próximos cumpleaños',
    seeAll: 'Ver todas tus personas',
    turns: (age: number) => `Cumple ${String(age)}`,
    today: 'Hoy',
    tomorrow: 'Mañana',
    todayBanner: '¡Hoy es su cumpleaños!',
    emptyTitle: 'Nadie cumple años en los próximos 30 días',
    emptyDescription: 'Agrega la fecha de cumpleaños de tus personas para verla aquí.',
    emptyAction: 'Ir a Personas',
    loadError: 'No pudimos cargar los cumpleaños.',
    retry: 'Reintentar',
  },
  meta: {
    listTitle: 'Personas',
    detailTitle: 'Persona',
  },
  header: {
    title: 'Personas',
    subtitle: 'Las personas de tus recuerdos, tengan o no Dandays.',
    gridView: 'Cuadrícula',
    networkView: 'Red',
    addPerson: 'Agregar persona',
    addShort: 'Agregar',
  },
  network: {
    subtitle: 'Tu red: tú al centro, tu gente alrededor y cómo se conectan entre ellos.',
    canvasAriaLabel: 'Red de tus personas',
    youLabel: 'Tú',
    legendLinked: 'Tu relación, con cuenta',
    legendUnlinked: 'Sin cuenta',
    legendConnected: 'Conectados entre ellos',
    panelEmptyTitle: 'Toca a alguien en la red',
    panelEmptyText:
      'Aquí verás con quién de tu gente está conectado y un enlace directo a su perfil.',
    connectedCount: (count: number) => {
      if (count === 0) {
        return 'Sin conexiones visibles con tu otra gente'
      }
      if (count === 1) {
        return 'Conectado con 1 de tus personas'
      }
      return `Conectado con ${String(count)} de tus personas`
    },
    unlinkedPanelHint:
      'Todavía no tiene cuenta vinculada. Cuando la vincules, verás sus conexiones con tu gente aquí.',
    viewProfileOf: (name: string) => `Ver perfil de ${name}`,
    privacyFootnote:
      'Solo ves conexiones entre personas que ya están en tu lista. Nunca aparece gente que tú no tengas.',
    truncatedNotice:
      'Mostrando tus primeras 150 personas en la red. Filtra por etiqueta para ver un grupo específico.',
    emptyTagTitle: (tagName: string) => `No hay personas en ${tagName}`,
    emptyTagText: 'Prueba con otra etiqueta o vuelve a ver toda tu red.',
    emptyTagAction: 'Ver toda tu red',
    errorTitle: 'No pudimos cargar tu red',
    errorText: 'Revisa tu conexión e inténtalo de nuevo.',
    mobileOnlyTitle: 'La vista de red está disponible en computadora',
    mobileOnlyText:
      'Por ahora puedes explorar cómo se conecta tu gente desde una pantalla más grande. En celular sigue usando la cuadrícula.',
    mobileOnlyAction: 'Ver en cuadrícula',
    nodeAriaLabel: (name: string, relationship: string | null, linked: boolean) => {
      const parts = [name]
      if (relationship !== null && relationship.trim() !== '') {
        parts.push(relationship)
      }
      parts.push(linked ? 'vinculada' : 'sin cuenta')
      return parts.join(', ')
    },
    announcementSelected: (name: string, count: number) =>
      count === 0
        ? `${name} seleccionada, sin conexiones visibles.`
        : count === 1
          ? `${name} seleccionada, conectada con 1 de tus personas.`
          : `${name} seleccionada, conectada con ${String(count)} de tus personas.`,
  },
  filters: {
    searchPlaceholder: 'Busca por apodo, nombre o @usuario',
    searchLabel: 'Buscar personas',
    all: 'Todas',
    linked: 'Con cuenta',
    unlinked: 'Sin cuenta',
    tagsLabel: 'Etiquetas:',
    allTags: 'Todas',
    manageTags: 'Administrar etiquetas',
    clearFilters: 'Quitar filtros',
  },
  card: {
    unlinkedBadge: 'Sin cuenta',
    pendingBadge: 'Solicitud pendiente',
    linkQuickAction: 'Vincular',
    linkQuickActionAria: (name: string) => `Vincular a ${name}`,
    loadMore: 'Ver más personas',
  },
  states: {
    loading: 'Cargando tus personas…',
    emptyTitle: 'Agrega a tu gente',
    emptyText:
      'Familia, amigos o tu mascota. No necesitan tener Dandays para estar en tus recuerdos.',
    noResultsTitle: (query: string, tagName: string | null) => {
      if (query !== '' && tagName !== null) {
        return `Nadie coincide con «${query}» en ${tagName}`
      }
      if (query !== '') {
        return `Nadie coincide con «${query}»`
      }
      if (tagName !== null) {
        return `No hay personas en ${tagName}`
      }
      return 'No encontramos personas con esos filtros'
    },
    noResultsText: 'Prueba con otro nombre o quita los filtros.',
    errorTitle: 'No pudimos cargar tus personas',
    errorText: 'Revisa tu conexión e inténtalo de nuevo. Tus datos están a salvo.',
    retry: 'Reintentar',
    notFoundTitle: 'Esta persona ya no está en tu lista',
    notFoundText: 'Puede que la hayas quitado o que el enlace ya no sea válido.',
    backToPersons: 'Volver a Personas',
  },
  form: {
    addTitle: 'Agregar persona',
    editTitle: (name: string) => `Editar a ${name}`,
    closeModal: 'Cerrar ventana',
    tabUnlinked: 'Sin cuenta',
    tabSearch: 'Buscar en Dandays',
    photoOptionalHint: 'Foto opcional · JPG, PNG o WebP',
    photoUpload: 'Subir foto',
    photoChange: 'Cambiar foto',
    photoRemove: 'Quitar foto',
    photoUseTheirs: 'Usar la suya',
    photoLinkedHint: 'Si no le pones foto, se usa la de su perfil de Dandays.',
    photoAlt: 'Vista previa de la foto',
    nickname: 'Apodo',
    nicknamePlaceholder: 'Ej. Lupita o Firulais',
    nicknameHintUnlinked:
      'Es como la verás en tus recuerdos. Puede ser un familiar, amigo o tu mascota.',
    nicknameHintLinked: (name: string) =>
      `Opcional porque tiene Dandays: sin apodo verás «${name}».`,
    relationship: 'Parentesco',
    relationshipPlaceholder: 'Ej. Abuela, Hermano, Mascota',
    birthday: 'Cumpleaños',
    lifeStatus: 'Estado',
    lifeStatusOptions: {
      unknown: 'No indicado',
      alive: 'Vive',
      deceased: 'Falleció',
    },
    phone: 'Teléfono o WhatsApp',
    phonePlaceholder: 'Ej. +52 55 1234 5678',
    email: 'Correo electrónico',
    emailPlaceholder: 'Ej. ana@correo.com',
    tags: 'Etiquetas',
    tagInputPlaceholder: 'Escribe o elige etiquetas…',
    tagCreate: (name: string) => `Crear etiqueta «${name}»`,
    removeTagAria: (name: string) => `Quitar etiqueta ${name}`,
    cancel: 'Cancelar',
    addSubmit: 'Agregar',
    saveSubmit: 'Guardar',
    removePerson: 'Quitar de mis personas',
    confirmRemoveTitle: (name: string) => `¿Quitar a ${name}?`,
    confirmRemoveText:
      'Dejará de aparecer en tu lista de personas. Esta acción no se puede deshacer.',
    confirmRemoveAction: 'Quitar persona',
  },
  userSearch: {
    placeholder: 'Busca por @usuario o nombre',
    label: 'Buscar en Dandays',
    hint: 'Escribe al menos 2 letras de un @usuario o 3 letras del nombre.',
    searching: 'Buscando…',
    emptyTitle: 'Nadie con ese nombre',
    emptyHint: 'Si conoces a esa persona, pídele su usuario o invítala por correo.',
    alreadyAdded: 'Ya está en tus personas',
    addAndLink: 'Agregar y vincular',
    notAcceptingRequests: 'No recibe solicitudes',
    outgoingPending: 'Solicitud pendiente',
    cancelRequest: 'Cancelar',
    incomingPending: 'Te envió solicitud',
    reviewRequest: 'Revisar',
    footnote:
      '«Agregar y vincular» la suma a tus personas y le envía una solicitud. Quedan conectados cuando la acepte.',
    error: 'No pudimos buscar en este momento. Intenta de nuevo.',
  },
  tagsModal: {
    title: 'Administrar etiquetas',
    newLabel: 'Nombre de la nueva etiqueta',
    newPlaceholder: 'Nueva etiqueta (ej. familia)',
    addButton: 'Crear',
    empty: 'Todavía no tienes etiquetas. Crea una arriba para organizar a tu gente.',
    personCount: (count: number) => (count === 1 ? '1 persona' : `${String(count)} personas`),
    rename: 'Renombrar',
    save: 'Guardar',
    delete: 'Borrar',
    confirmDeleteTitle: (name: string) => `¿Borrar la etiqueta «${name}»?`,
    confirmDeleteText: 'Se quitará de las personas que la tengan, pero nadie será eliminado.',
    confirmDeleteAction: 'Borrar etiqueta',
    created: 'Etiqueta creada.',
    renamed: 'Etiqueta actualizada.',
    deleted: 'Etiqueta borrada.',
  },
  profile: {
    back: 'Personas',
    edit: 'Editar',
    changePhoto: 'Cambiar foto',
    newMemoryWith: (name: string) => `Nuevo recuerdo con ${name}`,
    memoriesTitle: (name: string) => `Recuerdos con ${name}`,
    memoriesEmptyTitle: (name: string) => `Todavía no hay recuerdos con ${name}`,
    memoriesEmptyText: 'Cuando la menciones o compartan recuerdos entre ustedes, aparecerán aquí.',
    memoriesFilterEmpty: 'No hay recuerdos en esta categoría.',
    memoriesFilterAll: (count: number) => `Todos · ${String(count)}`,
    memoriesFilterMine: (count: number) => `Tuyos · ${String(count)}`,
    memoriesFilterTheirs: (name: string, count: number) => `De ${name} · ${String(count)}`,
    sharedByMe: 'Lo compartiste tú',
    sharedByThem: (name: string) => `Lo compartió ${name}`,
    loadMoreMemories: 'Ver más recuerdos',
    memoriesLoadFailed: 'No pudimos cargar los recuerdos.',
    createMemory: 'Crear un recuerdo',
    soon: 'Próximamente',
    detailsTitle: (name: string) => `Datos de ${name}`,
    connectedBadge: 'Conectados',
    pendingBadge: 'Solicitud pendiente',
    pendingSentTo: (username: string) => `Solicitud enviada a @${username}`,
    cancelPendingRequest: 'Cancelar solicitud',
    unlinkedPrompt: '¿Ya tiene Dandays o quieres invitarla?',
    linkAccount: 'Vincular con su usuario',
    inviteByEmail: 'Invitar por correo',
    labelNickname: 'Apodo',
    labelRelationship: 'Parentesco',
    labelBirthday: 'Cumpleaños',
    labelLifeStatus: 'Estado',
    labelPhone: 'Teléfono',
    labelEmail: 'Correo',
    labelTags: 'Etiquetas',
    labelAddedAt: 'Lo agregaste',
    emptyValue: '—',
  },
  linkModal: {
    title: (name: string) => `Vincular a ${name}`,
    subtitle:
      'Busca su cuenta. Le llegará una solicitud y, al aceptarla, quedará conectada a este registro.',
    sendButton: 'Enviar solicitud',
    cancel: 'Cancelar',
  },
  inviteEmailModal: {
    title: (name: string) => `Invitar a ${name}`,
    subtitle: 'Le enviaremos un correo para que cree su cuenta en Dandays.',
    emailLabel: 'Su correo',
    emailPlaceholder: 'ana@correo.com',
    previewLabel: 'Así le llegará',
    previewTitle: (senderName: string) => `${senderName} te invita a Dandays`,
    previewBody: 'Guarda y comparte tus recuerdos con tu familia y amigos.',
    sendButton: 'Enviar invitación',
    cancel: 'Cancelar',
  },
  acceptModal: {
    ariaLabel: 'Aceptar solicitud de conexión',
    headerWithLabel: (label: string) =>
      `Te agregó a sus personas como «${label}» y quiere conectar contigo.`,
    headerPlain: 'Quiere conectar contigo.',
    question: (name: string) => `¿Quién es ${name} para ti?`,
    optionExistingTitle: 'Ya lo tengo en mis personas',
    optionExistingSubtitle: 'Vincula su cuenta con un registro tuyo sin cuenta.',
    searchUnlinkedPlaceholder: 'Busca en tus personas sin cuenta',
    matchesNameBadge: 'Coincide con su nombre',
    keepDataHint: (name: string) => `Conservas apodo, foto, etiquetas y recuerdos de «${name}».`,
    noUnlinkedMatches: 'No encontramos personas sin cuenta con ese nombre.',
    optionNewTitle: 'Agregarlo como persona nueva',
    optionNewSubtitle: 'Se crea un registro nuevo ya vinculado.',
    nicknameLabel: 'Apodo (opcional)',
    nicknameHint: 'Sin apodo verás su nombre de Dandays.',
    relationshipLabel: 'Parentesco (opcional)',
    relationshipPlaceholder: 'Ej. Hermano, Amiga',
    alreadyLinkedNotice: (name: string) =>
      `Ya tienes a esta persona conectada como «${name}». Solo confirma para completar el vínculo.`,
    declineButton: 'Rechazar',
    acceptButton: 'Aceptar y conectar',
    loadingText: 'Cargando solicitud…',
    notPendingError: 'Esta solicitud ya no está disponible.',
    loadError: 'No pudimos cargar la solicitud. Intenta de nuevo.',
  },
  toasts: {
    personCreated: 'Persona agregada.',
    personUpdated: 'Cambios guardados.',
    personDeleted: 'Persona eliminada de tu lista.',
    photoUpdated: 'Foto actualizada.',
    uploadFailed: 'No pudimos subir la foto. Intenta de nuevo o guarda sin foto.',
    loadMoreFailed: 'No pudimos cargar más personas. Intenta de nuevo.',
    linkSent: (username: string) => `Le enviamos la solicitud a @${username}.`,
    linkCanceled: 'Solicitud cancelada.',
    linkAccepted: (name: string) => `Ahora estás conectado con ${name}.`,
    linkDeclined: 'Solicitud rechazada.',
    emailInviteSent: (email: string) =>
      `Si aún no tiene cuenta, le enviamos la invitación a ${email}.`,
  },
  linkErrors: {
    cannotLinkSelf: 'No puedes enviarte una solicitud a ti mismo.',
    personAlreadyLinked: 'Esa persona ya tiene cuenta vinculada, elige otra.',
    userAlreadyInPersons: 'Otra persona de tu lista ya está vinculada a ese usuario.',
    linkRequestPending: 'Ya existe una solicitud pendiente para esta persona o usuario.',
    incomingExists: 'Esta persona ya te envió una solicitud pendiente. Revísala en tus avisos.',
    requestsPaused: 'Esta persona no está recibiendo solicitudes por ahora.',
    notPending: 'Esta solicitud ya no está disponible.',
    linkLimitReached: 'Alcanzaste el límite de 3 solicitudes al mismo usuario en 24 horas.',
    emailInvalid: 'Escribe un correo válido.',
    emailLimitReached:
      'Alcanzaste el límite diario de invitaciones por correo. Intenta de nuevo mañana.',
    emailDeliveryFailed:
      'No pudimos enviar el correo en este momento. Revisa tu configuración de envío o intenta más tarde.',
  },
  validation: {
    nicknameRequired: 'Escribe un apodo para identificarla.',
    nicknameTooLong: 'Usa máximo 50 caracteres.',
    relationshipTooLong: 'Usa máximo 50 caracteres.',
    birthdayInvalid: 'Elige una fecha válida.',
    phoneInvalid: 'Escribe un teléfono válido (solo números, espacios, + o guiones).',
    emailInvalid: 'Escribe un correo válido.',
    tagRequired: 'Escribe el nombre de la etiqueta.',
    tagTooLong: 'Usa máximo 30 caracteres.',
    tagAlreadyExists: 'Ya tienes una etiqueta con ese nombre.',
    avatarType: 'Sube una foto JPG, PNG o WebP.',
    avatarSize: 'La foto pesa más de 5 MB. Elige una más ligera.',
    avatarInvalid: 'No pudimos usar esa foto. Prueba con otra.',
  },
  relations: {
    title: (name: string) => `Relaciones de ${name}`,
    viewList: 'Lista',
    viewGraph: 'Red',
    viewModeLabel: 'Vista de relaciones',
    privacyNote: 'Solo tú lo ves. No se avisa a nadie.',
    addButton: 'Agregar relación',
    hasAccountDot: '· tiene Dandays',
    inverseLine: (personName: string, inverseLabel: string) =>
      `${personName} aparece como «${inverseLabel.toLowerCase()}»`,
    menuTriggerLabel: (otherName: string) => `Acciones para la relación con ${otherName}`,
    editAction: 'Editar relación',
    removeAction: 'Quitar relación',
    emptyTitle: (name: string) => `Aún no hay relaciones de ${name}`,
    emptyText: 'Anota quién es quién: su papá, sus hermanos, su mascota… Solo tú lo verás.',
    noOthersTitle: (name: string) => `${name} es la única persona de tu lista`,
    noOthersText: (name: string) => `Agrega más personas para poder relacionarlas con ${name}.`,
    addPersonButton: 'Agregar persona',
    loadErrorTitle: 'No pudimos cargar las relaciones',
    loadErrorText: 'Revisa tu conexión e inténtalo de nuevo.',
    retry: 'Reintentar',
    graphAriaLabel: (name: string) => `Red de relaciones de ${name}`,
    graphNodeAriaLabel: (otherName: string, label: string, personName: string) =>
      `${otherName}, ${label.toLowerCase()} de ${personName}`,
    graphMoreAriaLabel: (remaining: number) =>
      `Ver ${String(remaining)} relaciones más en la lista`,
    graphHint: 'Toca a alguien para ir a su perfil.',
    modalAddTitle: (name: string) => `Agregar relación a ${name}`,
    modalEditTitle: 'Editar relación',
    modalStep1Question: (name: string) => `¿A quién relacionas con ${name}?`,
    modalSearchPlaceholder: 'Busca en tus personas',
    modalSearchLabel: 'Buscar persona',
    modalClearSearch: 'Limpiar búsqueda',
    modalNoSearchResults: 'No encontramos personas con ese nombre.',
    modalAlreadyRelated: (label: string, personName: string) =>
      `Ya es «${label.toLowerCase()}» de ${personName}`,
    modalEditExisting: 'Editar',
    modalStep1Footnote:
      'Las personas con las que ya tiene relación se ven atenuadas y se abren para editar.',
    modalLoadingPersons: 'Cargando tus personas…',
    modalPersonsLoadError: 'No pudimos cargar tus personas. Intenta de nuevo.',
    modalStep2WhoLabel: '¿Quién?',
    modalStep2ChangePerson: 'Cambiar',
    modalStep2KindQuestion: (otherName: string, personName: string) =>
      `¿Qué es ${otherName} de ${personName}?`,
    modalPreviewSelectHint: 'Elige una relación para ver cómo se verá en ambos perfiles.',
    modalPreviewSentence: (otherName: string, label: string, personName: string) =>
      `${otherName} es ${label.toLowerCase()} de ${personName}`,
    modalPreviewInversePrefix: (otherName: string, personName: string) =>
      `En el perfil de ${otherName}, ${personName} aparecerá como`,
    modalConflictBanner: (personName: string, otherName: string) =>
      `${personName} y ${otherName} ya tienen una relación. Edítala en lugar de agregar otra.`,
    modalConflictEditAction: 'Editar relación existente',
    modalSave: 'Guardar',
    modalCancel: 'Cancelar',
    modalClose: 'Cerrar ventana',
    confirmDeleteTitle: (personName: string, otherName: string) =>
      `¿Quitar la relación entre ${personName} y ${otherName}?`,
    confirmDeleteText:
      'Dejará de verse en el perfil de los dos. Las personas y sus recuerdos no cambian.',
    confirmDeleteAction: 'Quitar relación',
    toastSaved: (otherName: string, label: string, personName: string) =>
      `Listo: ${otherName} es ${label.toLowerCase()} de ${personName}`,
    toastUpdated: 'Relación actualizada.',
    toastDeleted: 'Relación quitada.',
    saveFailed: 'No pudimos guardar la relación. Intenta de nuevo.',
    deleteFailed: 'No pudimos quitar la relación. Intenta de nuevo.',
    loadFailed: 'No pudimos cargar las relaciones.',
    alreadyExistsFallback: 'Ya existe una relación entre estas dos personas.',
    mobileTabMemories: (count: number) => `Recuerdos · ${String(count)}`,
    mobileTabDetails: 'Datos',
    mobileTabRelations: (count: number) => `Relaciones · ${String(count)}`,
  },
} as const
