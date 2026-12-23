import { formatStorageBytes } from '@/lib/format-bytes'

export const memoriesCopy = {
  meta: {
    listTitle: 'Recuerdos · Dandays',
    folderTitle: (name: string) => `${name} · Recuerdos · Dandays`,
    memoryTitle: (title: string) => `${title} · Recuerdos · Dandays`,
  },
  onThisDay: {
    title: 'Un día como hoy',
    yearsAgo: (years: number) => (years === 1 ? 'Hace 1 año' : `Hace ${String(years)} años`),
    yearsAgoLower: (years: number) => (years === 1 ? 'hace 1 año' : `hace ${String(years)} años`),
    yearsLabel: 'Elegir año',
    weekNotice: 'Nada de este mismo día, pero sí de esta semana',
    randomNotice: 'Nada cerca de esta fecha. Te mostramos uno al azar',
    showAnother: 'Mostrar otro',
    openMemory: 'Ver recuerdo',
    fromOwner: (name: string) => `De ${name}`,
    files: (count: number) => (count === 1 ? '1 archivo' : `${String(count)} archivos`),
    moreThatYear: (count: number) =>
      count === 1 ? 'Y 1 recuerdo más ese año' : `Y ${String(count)} recuerdos más ese año`,
    noMemoriesTitle: 'Aquí aparecerán tus recuerdos de un día como hoy',
    noMemoriesDescription: 'Crea tu primer recuerdo con su fecha y, con el tiempo, volverá a ti.',
    onlyThisYearTitle: 'Aún es pronto para mirar atrás',
    onlyThisYearDescription:
      'Tus recuerdos son de este año. Cuando pase un año, aquí verás lo que viviste este día.',
    createMemory: 'Nuevo recuerdo',
    loadError: 'No pudimos cargar tus recuerdos de este día.',
    showAnotherError: 'No pudimos traer otro recuerdo. Intenta de nuevo.',
    retry: 'Reintentar',
  },
  sharedPreview: {
    title: 'Compartido contigo',
    seeAll: 'Ver todo',
    fromOwner: (name: string) => `De ${name}`,
    folderMeta: (memories: number) =>
      memories === 1 ? 'Rama · 1 recuerdo' : `Rama · ${String(memories)} recuerdos`,
    memoryMeta: (files: number) =>
      files === 1 ? 'Recuerdo · 1 archivo' : `Recuerdo · ${String(files)} archivos`,
    empty: 'Cuando alguien comparta una rama o un recuerdo contigo, aparecerá aquí.',
    loadError: 'No pudimos cargar lo compartido contigo.',
    retry: 'Reintentar',
  },
  root: {
    title: 'Recuerdos',
    searchPlaceholder: 'Buscar recuerdos y ramas',
    tabs: {
      mine: 'Mis recuerdos',
      shared: 'Compartidos conmigo',
      sharedShort: 'Compartidos',
    },
    views: {
      folders: 'Ramas',
      timeline: 'Línea de tiempo',
    },
    sectionLabel: 'Mis recuerdos',
    foldersHeading: (count: number) => `Ramas · ${String(count)}`,
    recentHeading: 'Agregados recientemente',
    newFolder: 'Nueva rama',
    newSubfolder: 'Nueva subrama',
    newMemory: 'Nuevo recuerdo',
    fabLabel: 'Crear rama o recuerdo',
    fabSheetTitle: 'Crear en Mis recuerdos',
    fabFolderSheetTitle: (name: string) => `En «${name}»`,
    firstTime: {
      title: 'Empieza con una rama',
      description:
        'Organiza tus fotos, videos y audios por momentos, familia o viajes. Después podrás agregar recuerdos dentro de cada rama.',
      cta: 'Crear mi primera rama',
    },
    loadError: {
      title: 'No pudimos cargar tus recuerdos',
      description: 'Hubo un problema al conectar con el servidor. Intenta de nuevo en un momento.',
      retry: 'Reintentar',
    },
  },
  counts: {
    memories: (count: number) => (count === 1 ? '1 recuerdo' : `${String(count)} recuerdos`),
    folders: (count: number) => (count === 1 ? '1 rama' : `${String(count)} ramas`),
    folderMeta: (memoryCount: number, childFolderCount: number) =>
      childFolderCount > 0
        ? `${memoryCount === 1 ? '1 recuerdo' : `${String(memoryCount)} recuerdos`} · ${childFolderCount === 1 ? '1 rama' : `${String(childFolderCount)} ramas`}`
        : memoryCount === 1
          ? '1 recuerdo'
          : `${String(memoryCount)} recuerdos`,
    createdOn: (date: string) => `creada el ${date}`,
  },
  privacy: {
    private: 'Solo tú',
    shared: 'Compartida',
    sharedMemory: 'Compartido',
    inherited: 'Heredada',
    inheritedMemory: 'Heredado',
    inheritedFrom: (folderName: string) => `Heredado de ${folderName}`,
    noInherit: 'No hereda',
    viewersLabel: (names: string[], total: number) => {
      if (total <= 0) {
        return 'Solo tú'
      }
      const listed = names.slice(0, 3)
      const rest = total - listed.length
      if (listed.length === 0) {
        return total === 1 ? 'Lo ve 1 persona' : `Lo ven ${String(total)} personas`
      }
      if (rest > 0) {
        return `Lo ven ${listed.join(', ')} y ${String(rest)} más`
      }
      return `Lo ven ${listed.join(', ')}`
    },
    viewersInline: (names: string[], total: number) => {
      const listed = names.slice(0, 3)
      const rest = total - listed.length
      if (listed.length === 0) {
        return total === 1 ? '1 persona' : `${String(total)} personas`
      }
      if (rest > 0) {
        return `${listed.join(', ')} y ${String(rest)} más`
      }
      return listed.join(', ')
    },
  },
  breadcrumbs: {
    ariaLabel: 'Ruta de navegación',
    mineRoot: 'Mis recuerdos',
    sharedBy: (name: string) => `Compartido por ${name}`,
  },
  folderDetail: {
    subfoldersHeading: (count: number) => `Ramas · ${String(count)}`,
    memoriesHeading: (count: number) => `Recuerdos · ${String(count)}`,
    sortLabel: 'Ordenar recuerdos',
    sortRecent: 'Más recientes',
    sortHappened: 'Fecha del recuerdo',
    shareButton: 'Compartir',
    menuLabel: (name: string) => `Opciones de «${name}»`,
    loadMore: 'Ver más recuerdos',
    emptyTitle: (name: string) => `«${name}» está vacía`,
    emptyDescription: 'Agrega un recuerdo o crea una subrama para empezar a organizarla.',
  },
  folderActions: {
    rename: 'Cambiar nombre',
    changeCover: 'Cambiar portada',
    share: 'Compartir',
    move: 'Mover a otra rama',
    delete: 'Eliminar rama',
    deleteHint: 'Solo se puede eliminar si está vacía',
  },
  folderDialogs: {
    close: 'Cerrar',
    cancel: 'Cancelar',
    save: 'Guardar',
    createTitle: 'Nueva rama',
    createSubmit: 'Crear rama',
    renameTitle: 'Cambiar nombre',
    moveTitle: 'Mover rama',
    moveSubmit: 'Mover',
    nameLabel: 'Nombre',
    namePlaceholder: 'Ej. Familia, Viajes, Fútbol',
    parentLabel: 'Dentro de',
    rootOption: 'Mis recuerdos (nivel principal)',
    inheritNotice: (parentName: string, audience: string) =>
      `Heredará quién ve «${parentName}»: ${audience}.`,
    inheritPrivateNotice: (parentName: string) =>
      `Heredará la privacidad de «${parentName}» (solo tú).`,
    moveWarning: 'Al moverla cambiará quién la ve según la rama destino.',
    deleteTitle: (name: string) => `¿Eliminar «${name}»?`,
    deleteDescription: 'Quienes la tenían compartida dejarán de verla.',
    deleteConfirm: 'Eliminar rama',
    notEmptyTitle: 'No se puede eliminar',
    notEmptyDescription: (childCount: number, memoryCount: number) => {
      const parts: string[] = []
      if (childCount > 0) {
        parts.push(childCount === 1 ? '1 rama' : `${String(childCount)} ramas`)
      }
      if (memoryCount > 0) {
        parts.push(memoryCount === 1 ? '1 recuerdo' : `${String(memoryCount)} recuerdos`)
      }
      const summary = parts.length > 0 ? parts.join(' y ') : 'contenido'
      return `Esta rama tiene ${summary}. Muévelos o elimínalos primero.`
    },
    notEmptyClose: 'Entendido',
    coverTitle: (name: string) => `Portada de «${name}»`,
    coverAutoNote: 'Sin portada se usa la foto más reciente.',
    coverEmpty: 'Todavía no hay fotos en esta rama ni en sus subramas.',
    coverRemove: 'Quitar portada',
    coverLoadMore: 'Cargar más fotos',
    coverSelectedBadge: 'Seleccionada',
    coverUploadOther: 'Subir otra imagen',
  },
  composer: {
    createTitle: 'Nuevo recuerdo',
    editTitle: 'Editar recuerdo',
    close: 'Cerrar',
    folderButtonLabel: 'Elegir rama del recuerdo',
    folderLabel: 'Rama',
    folderPlaceholder: 'Elige una rama...',
    moveFolderWarning: 'Al moverlo de rama cambiará quién lo ve.',
    titlePlaceholder: 'Ponle un título',
    titleAriaLabel: 'Título del recuerdo',
    descriptionPlaceholder: (firstName: string) => `¿Qué pasó ese día, ${firstName}? (opcional)`,
    descriptionAriaLabel: 'Descripción del recuerdo',
    addToMemory: 'Agrega a tu recuerdo',
    addPhotos: 'Agregar fotos, videos o audios',
    addDate: 'Agregar fecha del recuerdo',
    addPlace: 'Agregar lugar',
    addPersons: 'Etiquetar personas',
    addMoreFiles: 'Agregar más archivos',
    dateLabel: 'Fecha del recuerdo',
    placePlaceholder: 'Ej. Casa de la abuela, Oaxaca',
    placeApply: 'Listo',
    personsSearchPlaceholder: 'Busca entre tus personas',
    personsEmpty: 'No encontramos personas con ese nombre.',
    personsLoading: 'Buscando…',
    personsMissingHint: '¿No está en tu lista?',
    personsSelectedListLabel: (count: number) =>
      count === 1 ? '1 persona seleccionada' : `${String(count)} personas seleccionadas`,
    addEmotion: '¿Cómo te sentiste?',
    emotionHeading: '¿Cómo te sentiste con este recuerdo?',
    emotionFamiliesTabLabel: 'Familias de emociones',
    emotionLimitHint: (count: number, max: number) =>
      `${String(count)}/${String(max)} seleccionadas`,
    emotionsSelectedListLabel: (count: number) =>
      count === 1 ? '1 emoción seleccionada' : `${String(count)} emociones seleccionadas`,
    privacyButtonAria: (summary: string) => `Privacidad: ${summary}. Cambiar`,
    privacyPillInherited: (count: number) =>
      count > 0 ? `Heredado · ${String(count)}` : 'Heredado',
    privacyPillOnlyMe: 'Solo tú',
    privacyPillSelected: (count: number) => (count > 0 ? `Algunos · ${String(count)}` : 'Algunos'),
    privacyPillContacts: (count: number) =>
      count > 0 ? `Contactos · ${String(count)}` : 'Contactos',
    privacyPillPublic: 'Público',
    personsCreate: 'Agregar persona nueva',
    removeChip: (label: string) => `Quitar ${label}`,
    removeFile: (name: string) => `Quitar ${name}`,
    submitCreate: 'Crear recuerdo',
    submitCreateWithFiles: (count: number) =>
      count === 1 ? 'Crear recuerdo · 1 archivo' : `Crear recuerdo · ${String(count)} archivos`,
    submitEdit: 'Guardar cambios',
  },
  upload: {
    title: (memoryTitle: string) => `Subiendo a «${memoryTitle}»`,
    addFilesTitle: 'Agregar archivos',
    close: 'Cerrar',
    dropHint: 'Elige fotos, videos o audios para subir a este recuerdo.',
    pickFiles: 'Elegir archivos',
    limitsHint: 'Máximo 20 archivos por lote · Fotos 15 MB · Audios 25 MB · Videos 50 MB.',
    statusDone: 'Listo',
    statusUploading: 'Subiendo…',
    statusWaiting: 'En espera',
    statusError: 'No se pudo subir',
    retry: 'Reintentar',
    progressSummary: (done: number, total: number) => `${String(done)} de ${String(total)} listos`,
    yourStorage: 'Tu espacio',
    storageUsage: (used: string, limit: string) => `${used} de ${limit} usados`,
    continueLater: 'Seguir después',
    viewMemory: 'Ver recuerdo',
    doneAction: 'Listo',
    noSpaceTitle: 'Ya no tienes espacio',
    noSpaceDescription: (usedBytes: number, limitBytes: number) =>
      `Llevas ${formatStorageBytes(usedBytes)} de ${formatStorageBytes(limitBytes)} usados. Libera archivos o mejora tu plan para seguir subiendo.`,
    upgradePlan: 'Mejorar plan',
    viewStorage: 'Ver mi espacio',
    planSoon: 'Disponible próximamente',
    cancelTitle: '¿Cancelar las subidas pendientes?',
    cancelDescription:
      'Los archivos que ya terminaron se conservarán en el recuerdo. Los pendientes se cancelarán.',
    cancelConfirm: 'Cancelar pendientes',
    cancelKeep: 'Seguir subiendo',
    validationTooMany: 'Solo puedes subir hasta 20 archivos por lote.',
    validationTypeNotAllowed: 'Tipo de archivo no permitido.',
    validationFileTooLarge: (maxLabel: string) => `Supera el máximo permitido (${maxLabel}).`,
    validationEmptyFile: 'El archivo está vacío.',
    commentLabel: 'Agregar un comentario (opcional)',
    commentPlaceholder: 'Escribe algo sobre estos archivos…',
  },
  memoryDetail: {
    addPhotos: 'Agregar fotos',
    share: 'Compartir',
    menuLabel: 'Opciones del recuerdo',
    privacyButton: 'Privacidad',
    privacyButtonAria: (summary: string) =>
      `Privacidad del recuerdo: ${summary}. Cambiar quién lo ve y quién sube`,
    privacySummaryOnlyMe: 'Solo yo',
    privacySummaryInherited: (count: number) =>
      count > 0 ? `Heredado · ${String(count)}` : 'Heredado',
    privacySummarySelected: (count: number) =>
      count > 0 ? `Algunos · ${String(count)}` : 'Solo algunos',
    privacySummaryContacts: 'Todos mis contactos',
    privacySummaryPublic: 'Público',
    publicPill: 'Público',
    edit: 'Editar recuerdo',
    chooseCover: 'Elegir portada',
    move: 'Mover a otra rama',
    delete: 'Eliminar recuerdo',
    deleteTitle: (title: string) => `¿Eliminar «${title}»?`,
    deleteDescription:
      'Se borrarán sus fotos, comentarios y me gusta. Esta acción no se puede deshacer.',
    deleteConfirm: 'Eliminar recuerdo',
    coverBadge: 'Portada',
    openPhoto: (index: number, total: number) =>
      `Abrir archivo ${String(index)} de ${String(total)}`,
    noMediaTitle: 'Todavía no hay archivos en este recuerdo',
    noMediaDescription: 'Agrega fotos, videos o audios para revivir este momento.',
    mentionsHeading: 'Aparecen',
    whoSeesHeading: 'Quién lo ve',
    whoSeesManage: 'Administrar',
    whoSeesPrivate: 'Solo tú puedes ver este recuerdo.',
    whoSeesPeopleCount: (count: number) =>
      count === 1 ? '1 persona' : `${String(count)} personas`,
    contributionsHeading: (count: number) => `Aportaciones · ${String(count)}`,
    contributionsEmpty: 'Aún no hay archivos subidos.',
    contributionLine: (name: string, count: number) =>
      count === 1 ? `${name} · 1 archivo` : `${name} · ${String(count)} archivos`,
    storageNotice: (bytes: number) => `Ocupa ${formatStorageBytes(bytes)} de tu espacio`,
    chooseCoverTitle: 'Elegir portada del recuerdo',
    chooseCoverHint:
      'Elige una foto del recuerdo, sube otra imagen o quita la portada para usar la más reciente.',
    chooseCoverEmpty:
      'Todavía no hay fotos en este recuerdo. Sube otra imagen para usarla como portada.',
    seeAllTile: (total: number) => `Ver las ${String(total)}`,
    seeAll: (total: number) => `Ver todas (${String(total)})`,
    openPhotoButton: 'Abrir foto',
    viewLarge: 'Ver en grande',
    tileQuickActionsAria: 'Reacciones y comentarios rápidos',
    tileQuickCommentLabel: 'Comentarios rápidos',
    tileQuickCommentAria: (count: number) =>
      count > 0
        ? `Comentar en archivo (${String(count)} ${count === 1 ? 'comentario' : 'comentarios'})`
        : 'Comentar en archivo',
    tileMobilePillAria: (reactions: number, comments: number) =>
      `Reacciones (${String(reactions)}) y comentarios (${String(comments)})`,
    tileQuickActionsShort: 'Reaccionar',
    quickCommentsTitle: 'Comentarios del archivo',
    quickCommentsEmpty: 'Aún no hay comentarios en este archivo.',
    quickCommentsError: 'No pudimos cargar los comentarios.',
  },
  gallery: {
    metaTitle: 'Todas las fotos',
    title: 'Todas las fotos',
    back: 'Volver al recuerdo',
    eyebrow: (memoryTitle: string, date: string) => `${memoryTitle} · ${date}`,
    filtersLabel: 'Filtrar por tipo',
    filterAll: (count: number) => `Todo · ${String(count)}`,
    filterPhotos: (count: number) => `Fotos · ${String(count)}`,
    filterVideos: (count: number) => `Videos · ${String(count)}`,
    filterAudio: (count: number) => `Audio · ${String(count)}`,
    groupingLabel: 'Agrupar',
    groupByUploader: 'Por quién las subió',
    groupByDate: 'Por fecha de subida',
    you: 'Tú',
    groupCount: (count: number) => `· ${String(count)}`,
    select: 'Seleccionar',
    cancelSelect: 'Cancelar',
    selectedCount: (count: number) =>
      count === 1 ? '1 seleccionada' : `${String(count)} seleccionadas`,
    selectHint: 'Toca las fotos que quieras elegir',
    deleteSelected: 'Eliminar',
    useAsCover: 'Usar como portada',
    deleteTitle: (count: number) =>
      count === 1 ? '¿Eliminar 1 archivo?' : `¿Eliminar ${String(count)} archivos?`,
    deleteDescription:
      'Se quitarán permanentemente del recuerdo, con sus comentarios y me gusta, y se liberará tu espacio.',
    deleteConfirm: 'Eliminar',
    deleted: (count: number) =>
      count === 1 ? 'Se eliminó 1 archivo' : `Se eliminaron ${String(count)} archivos`,
    deletePartial: (done: number, total: number) =>
      `Se eliminaron ${String(done)} de ${String(total)}. Intenta de nuevo con los que faltan.`,
    openItem: (index: number, total: number) =>
      `Abrir archivo ${String(index)} de ${String(total)}`,
    selectItem: (index: number) => `Seleccionar archivo ${String(index)}`,
    loadMore: 'Cargar más',
    emptyFilterTitle: 'No hay archivos de este tipo',
    emptyFilterDescription: 'Prueba con otro filtro.',
    emptyTitle: 'Todavía no hay archivos en este recuerdo',
    emptyDescription: 'Agrega fotos, videos o audios para revivir este momento.',
  },
  lightbox: {
    allMedia: 'Ver todas',
    ariaLabel: 'Visor de archivo',
    close: 'Cerrar visor',
    previous: 'Archivo anterior',
    next: 'Archivo siguiente',
    counter: (index: number, total: number) => `${String(index)} de ${String(total)}`,
    uploadedBy: (name: string) => `Subido por ${name}`,
    menuLabel: 'Opciones del archivo',
    useAsMemoryCover: 'Usar como portada del recuerdo',
    useAsFolderCover: (folderName: string) => `Usar como portada de «${folderName}»`,
    download: 'Descargar',
    deletePhoto: 'Eliminar archivo',
    deleteConfirmTitle: '¿Eliminar este archivo?',
    deleteConfirmDescription: 'Se quitará permanentemente del recuerdo y se liberará tu espacio.',
    deleteConfirmOtherUploader: (uploaderName: string) =>
      `Lo subió ${uploaderName}. Solo tú, como dueño del recuerdo, puedes eliminarlo.`,
    deleteConfirmAction: 'Eliminar',
    audioHint: 'Nota de voz o audio del recuerdo',
  },
  validation: {
    folderNameRequired: 'Escribe un nombre para la rama.',
    folderNameTooLong: 'Máximo 80 caracteres.',
    invalidFolderMove: 'No puedes mover una rama dentro de sí misma o una de sus subramas.',
    folderTooDeep: 'No puedes crear ramas con más de 10 niveles de profundidad.',
    memoryTitleRequired: 'Ponle un título al recuerdo.',
    memoryTitleTooLong: 'Máximo 120 caracteres.',
    memoryDescriptionTooLong: 'Máximo 5000 caracteres.',
    memoryPlaceTooLong: 'Máximo 200 caracteres.',
    memoryDateInvalid: 'Usa una fecha válida.',
    folderRequired: 'Elige una rama para guardar el recuerdo.',
    folderMissing: 'Esa rama ya no existe, elige otra.',
    invalidCover: 'Ese archivo no se puede usar como portada.',
    coverTypeNotAllowed: 'Solo puedes subir imágenes JPG, PNG o WebP.',
    coverFileTooLarge: 'La imagen supera el máximo permitido (10 MB).',
  },
  media: {
    uploadCommentFailed: 'Los archivos se subieron, pero no pudimos guardar tu comentario.',
  },
  toasts: {
    folderCreated: 'Rama creada',
    folderRenamed: 'Nombre actualizado',
    folderMoved: 'Rama movida',
    folderDeleted: 'Rama eliminada',
    coverUpdated: 'Portada actualizada',
    coverRemoved: 'Portada quitada',
    memoryCreated: 'Recuerdo creado',
    memoryUpdated: 'Cambios guardados',
    memoryDeleted: 'Recuerdo eliminado',
    mediaDeleted: 'Archivo eliminado',
    loadMoreFailed: 'No pudimos cargar más elementos.',
    uploadFailed: 'No pudimos preparar la subida de archivos.',
    shareSaved: 'Cambios guardados',
    commentDeleted: 'Comentario eliminado',
    likeFailed: 'No pudimos actualizar tu reacción.',
  },
  comments: {
    heading: (count: number) => (count === 1 ? '1 comentario' : `${String(count)} comentarios`),
    placeholder: 'Escribe un comentario…',
    send: 'Enviar',
    cannotEditNote: 'Los comentarios no se pueden editar una vez publicados.',
    empty: 'Aún no hay comentarios. ¡Sé el primero en escribir algo!',
    onPhoto: 'En una foto',
    deleteLabel: 'Eliminar comentario',
    menuLabel: 'Opciones del comentario',
    loadMore: 'Ver más comentarios',
    emptyValidation: 'Escribe un comentario antes de enviar.',
  },
  likes: {
    reactLabel: 'Reaccionar',
    pickerAriaLabel: 'Elegir reacción',
    reactions: {
      like: { emoji: '👍', label: 'Me gusta' },
      love: { emoji: '❤️', label: 'Me encanta' },
      haha: { emoji: '😂', label: 'Me divierte' },
      sad: { emoji: '😢', label: 'Me entristece' },
      wow: { emoji: '😮', label: 'Me asombra' },
    },
    whoLikedTitle: 'Reacciones',
    whoLikedButton: (count: number) => (count === 1 ? '1 reacción' : `${String(count)} reacciones`),
    tabsAriaLabel: 'Filtrar reacciones por tipo',
    allTab: (count: number) => `Todas ${String(count)}`,
    reactionTabAriaLabel: (label: string, count: number) => `${label} · ${String(count)}`,
    empty: 'Aún nadie ha reaccionado.',
    loadMore: 'Ver más',
  },
  share: {
    folderTitle: (name: string) => `Compartir «${name}»`,
    searchPlaceholder: 'Agrega personas o etiquetas',
    searchEmpty: 'No encontramos personas ni etiquetas.',
    inheritToggleTitle: (parentName: string) => `Heredar de «${parentName}»`,
    inheritToggleHint: 'Quienes vean la rama padre también verán esta rama.',
    directHeading: 'Agregadas aquí',
    directEmpty: 'Todavía no has compartido esto directamente con nadie.',
    inheritedHeading: (parentName: string) => `Heredadas de «${parentName}»`,
    inheritedSummary: (count: number) =>
      count === 1 ? '1 persona o etiqueta hereda acceso' : `${String(count)} heredan acceso`,
    showInherited: 'Ver',
    hideInherited: 'Ocultar',
    levelComment: 'Ve y comenta',
    folderLevelNote:
      'En las ramas todos ven y comentan. Para que alguien suba fotos, invítalo desde un recuerdo.',
    unlinkedNote: 'Aún sin vincular · lo verá cuando se vincule',
    tagBadge: (count: number) =>
      count === 1 ? 'Etiqueta · 1 persona' : `Etiqueta · ${String(count)} personas`,
    removeAccess: (name: string) => `Quitar acceso a ${name}`,
    notifyFooter: 'Les llegará un aviso a las personas nuevas.',
    save: 'Guardar',
    discardTitle: '¿Salir sin guardar?',
    discardDescription: 'Tienes cambios sin guardar en los permisos.',
    discardConfirm: 'Descartar cambios',
    discardKeep: 'Seguir editando',
    memoryShareModal: {
      title: (memoryTitle: string) => `Compartir «${memoryTitle}»`,
      activePill: 'Público · cualquiera con el enlace',
      openPrivacy: 'Abrir Privacidad',
      privacyHint: 'Para cambiar quién lo ve o quién sube, abre «Privacidad».',
      disableConfirmExtra: (modeLabel: string) => `En Dandays lo seguirán viendo: ${modeLabel}.`,
      notPublicTitle: 'Este recuerdo no es público',
      notPublicViewers: (summary: string) =>
        `No tiene enlace ni QR. Lo ven en Dandays: ${summary}.`,
      notPublicOnlyMeWarning:
        'No tiene enlace ni QR y solo tú puedes verlo. Nadie más tiene acceso en Dandays; si quieres invitar a alguien sin hacerlo público, abre «Privacidad».',
      makePublic: 'Hacerlo público',
      familyLinkTitle: 'Enlace para tu familia',
      familyLinkDescription: 'Solo lo abren quienes ya tienen acceso, con su sesión.',
      copy: 'Copiar',
    },
    publicLink: {
      title: 'Enlace público y QR',
      activeBadge: 'Activo',
      offDescription: 'Apagado. Solo lo ven las personas de arriba.',
      onDescription: 'Cualquiera con el enlace o el QR puede verlo sin iniciar sesión.',
      switchLabel: 'Enlace público y QR',
      qrAriaLabel: 'Código QR del enlace público',
      desktopQrHint: 'Imprímelo para tu evento o mándalo por WhatsApp. Se abre sin cuenta.',
      mobileScanHint: 'Escanéalo con la cámara del celular',
      downloadImage: 'Descargar imagen',
      downloadQr: 'Descargar QR',
      print: 'Imprimir',
      share: 'Compartir',
      urlAriaLabel: 'Enlace público del recuerdo',
      copyLink: 'Copiar enlace',
      copiedToast: 'Enlace copiado',
      copyFailedToast: 'No pudimos copiar el enlace. Inténtalo de nuevo.',
      enabledToast: 'Enlace público activado',
      rotatedToast: 'Listo, este es tu enlace nuevo',
      disabledToast: 'Enlace desactivado',
      loadError: 'No pudimos cargar el enlace público.',
      updateError: 'No pudimos actualizar el enlace. Inténtalo de nuevo',
      retry: 'Reintentar',
      permissionsHeading: 'Qué pueden hacer con el enlace',
      viewOnlyTitle: 'Solo ver',
      viewOnlyDescription: 'Ven las fotos y la descripción. No pueden comentar ni subir nada.',
      contributeTitle: 'Ver y subir fotos (eventos)',
      comingSoonBadge: 'Próximamente',
      contributeDescription:
        'Para bodas o cumpleaños: los invitados suben sus fotos desde el QR. Cuando esté disponible pedirá iniciar sesión rápido en Dandays, para evitar spam y saber quién subió cada foto.',
      rotateAction: 'Crear enlace nuevo',
      disableAction: 'Desactivar enlace',
      independentNote:
        'El enlace se guarda al momento; «Guardar» es solo para las personas de arriba. Desde aquí no se ve quién lo abrió.',
      enableModal: {
        title: '¿Activar el enlace público?',
        warningLead: 'Cualquiera con el enlace o el QR podrá ver este recuerdo sin iniciar sesión',
        warningTail: ', aunque no esté en tu lista de personas. Si lo reenvían, también lo verán.',
        willShowHeading: 'Se verá',
        willShowItems: [
          'Título, fecha, lugar y emociones',
          'Descripción',
          'Fotos, videos y audios (también los que se agreguen después)',
        ],
        willShowOwner: (ownerName: string) => `Tu nombre («${ownerName}»)`,
        willShowOwnerFallback: 'Tu nombre',
        wontShowHeading: 'No se verá',
        wontShowItems: [
          'Las personas etiquetadas y tus apodos',
          'Comentarios y me gusta',
          'Tus ramas y tus otros recuerdos',
        ],
        footerNote:
          'Puedes desactivarlo cuando quieras y el enlace dejará de funcionar al instante.',
        confirm: 'Activar enlace',
      },
      disableModal: {
        title: '¿Desactivar el enlace público?',
        bodyStart: 'El enlace y ',
        bodyStrong: 'todos los QR que compartiste o imprimiste dejarán de funcionar al instante',
        bodyEnd:
          '. Quien lo abra verá «Este recuerdo ya no está disponible». Las personas de tu lista lo siguen viendo en Dandays.',
        redNote: 'Si ya lo imprimiste, tendrás que imprimir el QR nuevo.',
        confirm: 'Desactivar enlace',
      },
      rotateModal: {
        title: '¿Crear un enlace nuevo?',
        bodyStart: 'Úsalo si el enlace llegó a quien no debía. El enlace actual y ',
        bodyStrong: 'los QR anteriores dejarán de funcionar al instante',
        bodyEnd: ' y tendrás un QR distinto.',
        redNote: 'Si ya lo imprimiste, tendrás que imprimir el QR nuevo.',
        confirm: 'Crear enlace nuevo',
      },
      printModal: {
        title: 'Imprimir tarjeta con QR',
        eyebrow: 'Escanea y mira las fotos',
        sharedBy: (ownerName: string) => `Compartido por ${ownerName} · no necesitas cuenta`,
        sharedByFallback: 'No necesitas cuenta',
        brandAlt: 'Dandays',
        printAction: 'Imprimir',
      },
    },
  },
  privacyModal: {
    title: (memoryTitle: string) => `Privacidad de «${memoryTitle}»`,
    draftTitle: '¿Quién verá este recuerdo?',
    subtitle:
      'Quién lo ve y quién puede agregar cosas. Para mandar el enlace o el QR usa «Compartir».',
    draftSubtitle: 'Elige quién lo ve y quién puede subir fotos, videos o audios desde el inicio.',
    viewHeading: '¿Quién puede ver este recuerdo?',
    uploadHeading: '¿Quién puede subir fotos, videos o audios?',
    modeLabels: {
      only_me: 'Solo yo',
      inherit: 'Heredar de la rama',
      contacts: 'Todos mis contactos',
      selected: 'Solo algunos',
      public: 'Público',
    },
    viewOptions: {
      onlyMeTitle: 'Solo yo',
      onlyMeDescription: 'Nadie más lo ve.',
      inheritTitle: 'Heredar de la rama',
      inheritDescription: 'Quien ve la rama, más las personas que sumes aquí.',
      contactsTitle: 'Todos mis contactos',
      contactsDescription: (count: number) =>
        `Todas las personas de tu lista que tienen cuenta en Dandays (hoy ${String(count)}). Incluye a las que vincules después.`,
      selectedTitle: 'Solo algunos',
      selectedDescription: 'Solo las personas o etiquetas elegidas aquí. No hereda de la rama.',
      publicTitle: 'Público (todos con el enlace o QR)',
      publicDescription: 'Cualquiera con el enlace o el QR lo verá sin iniciar sesión.',
    },
    uploadOptions: {
      onlyMeTitle: 'Solo yo',
      onlyMeDescription: 'Nadie más puede subir archivos.',
      inheritTitle: 'Heredar de la rama',
      inheritDescription: (folderName: string | null) =>
        folderName !== null && folderName !== ''
          ? `En «${folderName}» hoy solo tú subes.`
          : 'En las ramas hoy solo tú subes.',
      contactsTitle: 'Todos mis contactos',
      contactsDescription: (count: number) =>
        `Todas las personas vinculadas de tu lista (hoy ${String(count)}).`,
      selectedTitle: 'Solo algunos',
      selectedDescription: 'Las personas o etiquetas elegidas aquí.',
      qrSoonTitle: 'Cualquiera con cuenta desde el QR',
      qrSoonBadge: 'Próximamente',
      qrSoonDescription:
        'Para bodas o cumpleaños: los invitados suben sus fotos desde el QR. Cuando esté disponible pedirá iniciar sesión rápido en Dandays.',
    },
    inheritFolderSummary: (folderName: string, count: number) =>
      count === 0
        ? `En «${folderName}» hoy solo tú lo ves`
        : count === 1
          ? `1 persona ve «${folderName}»`
          : `${String(count)} personas ven «${folderName}»`,
    inheritNoFolderSummary: 'Elige una rama en el recuerdo para ver quién hereda acceso.',
    inheritExtrasLabel: 'Además aquí:',
    inheritAddMore: '+ Agregar a alguien más',
    selectedViewEmpty: 'Todavía no has elegido quién puede ver este recuerdo.',
    selectedUploadEmpty: 'Todavía no has elegido quién puede subir archivos.',
    pinnedUploadBadge: 'Sube · también ve',
    pinnedUploadNote: 'Para quitarlo de aquí, quítalo primero de la sección 2.',
    publicWarning:
      'Cualquiera con el enlace o el QR lo verá sin iniciar sesión. El QR y el enlace están en «Compartir».',
    publicBaseLabel: 'Dentro de Dandays lo ven',
    publicBaseHint: 'Si quitas el enlace público, el recuerdo se queda con esta opción.',
    uploaderAlsoViewsNote: (names: string[]) =>
      `${names.join(', ')} ${names.length === 1 ? 'puede' : 'pueden'} subir, así que también lo ve aunque no esté en la rama. Lo que suba ocupa tu espacio.`,
    contactsLockReason: 'Quien puede subir también ve: elige «Todos mis contactos» o «Público».',
    notifyFooter: 'A quien agregues le llegará un aviso.',
    draftFooter: 'Se guardará al crear el recuerdo.',
    save: 'Guardar',
    done: 'Listo',
    savedToast: 'Privacidad guardada',
    retry: 'Reintentar',
    confirmPublic: {
      title: '¿Hacer público este recuerdo?',
      saveNote: 'Después de guardar, el enlace y el QR quedan en «Compartir».',
      draftNote: 'Al crear el recuerdo, el enlace y el QR quedarán en «Compartir».',
      confirm: 'Hacer público',
    },
    confirmUnpublic: {
      title: '¿Quitar el enlace público?',
      bodyStart: 'El enlace y ',
      bodyStrong: 'todos los QR que compartiste o imprimiste dejarán de funcionar al instante',
      bodyEnd: '.',
      remainingMode: (label: string) => `Quedará en: ${label}`,
      confirm: 'Quitar enlace',
    },
  },
  shared: {
    title: 'Compartidos conmigo',
    viewAll: 'Ver todo',
    backToShared: 'Volver a Compartidos',
    groupSubtitle: (label: string | null, folderCount: number, memoryCount: number) => {
      const parts: string[] = []
      if (folderCount > 0) {
        parts.push(folderCount === 1 ? '1 rama' : `${String(folderCount)} ramas`)
      }
      if (memoryCount > 0) {
        parts.push(memoryCount === 1 ? '1 recuerdo' : `${String(memoryCount)} recuerdos`)
      }
      const sharedText = `te compartió ${parts.join(' y ')}`
      return label !== null ? `${label} · ${sharedText}` : sharedText
    },
    levelCommentBadge: 'Ves y comentas',
    levelContributeBadge: 'Puedes subir fotos',
    emptyTitle: 'Aún nadie te ha compartido',
    emptyDescription:
      'Cuando tus personas compartan ramas o recuerdos contigo, aparecerán organizados aquí.',
    emptyCta: 'Ir a Personas',
    loadMoreGroups: 'Ver más personas',
    loadMoreItems: 'Ver más compartidos',
  },
  timeline: {
    allFolders: 'Todas las ramas',
    allYears: 'Todos',
    moreFolders: 'Más ramas',
    estimatedDate: 'Sin fecha exacta',
    emptyTitle: 'No hay recuerdos para este filtro',
    emptyDescription: 'Prueba seleccionando otro año u otra rama.',
    clearFilters: 'Ver todos',
    loadMore: 'Ver más recuerdos',
  },
  search: {
    placeholder: 'Buscar recuerdos y ramas',
    clear: 'Limpiar búsqueda',
    cancel: 'Cancelar',
    minCharsHint: 'Escribe al menos 2 letras para buscar.',
    resultsFor: (query: string) => `Resultados para «${query}»`,
    resultsCount: (count: number) => (count === 1 ? '1 resultado' : `${String(count)} resultados`),
    scopeLabel: 'Dónde buscar',
    scopes: {
      all: 'Todo',
      mine: 'Míos',
      shared: 'Compartidos',
    },
    foldersHeading: (count: number) => `Ramas · ${String(count)}`,
    memoriesHeading: (count: number) => `Recuerdos · ${String(count)}`,
    inFolder: (name: string) => `En ${name}`,
    sharedBy: (name: string) => `Compartido por ${name}`,
    moreFoldersHint: (query: string) =>
      `Hay más ramas con «${query}». Escribe algo más específico.`,
    matchLabels: {
      place: 'Lugar:',
      person: 'Aparece:',
      description: 'Descripción:',
    },
    loadMore: 'Cargar más',
    emptyTitle: (query: string) => `No encontramos «${query}»`,
    emptyDescription:
      'Revisa cómo está escrito o prueba con otra palabra: el nombre de una rama, un lugar o alguien que aparezca.',
    emptySharedTitle: (query: string) => `Nada compartido contigo con «${query}»`,
    emptySharedDescription: 'Sí aparece en tus propios recuerdos.',
    emptyMineTitle: (query: string) => `Nada en tus recuerdos con «${query}»`,
    emptyMineDescription: 'Sí aparece en recuerdos compartidos contigo.',
    seeInAll: 'Ver en Todo',
    errorTitle: 'No pudimos buscar',
    errorDescription: 'Revisa tu conexión e inténtalo otra vez.',
    retry: 'Reintentar',
  },
} as const
