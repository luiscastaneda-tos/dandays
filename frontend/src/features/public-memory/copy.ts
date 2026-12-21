import type { PublicMemoryEmotion } from '@/features/public-memory/types'

export const publicMemoryCopy = {
  meta: {
    title: 'Un recuerdo compartido contigo · Dandays',
    description: 'Alguien compartió un recuerdo contigo en Dandays.',
  },
  header: {
    login: 'Iniciar sesión',
  },
  sharedBy: {
    action: 'compartió este recuerdo',
  },
  emotions: {
    happy: { emoji: '😊', label: 'Feliz' },
    sad: { emoji: '😢', label: 'Triste' },
    angry: { emoji: '😠', label: 'Con enojo' },
    nostalgic: { emoji: '🥹', label: 'Con nostalgia' },
    grateful: { emoji: '🙏', label: 'Con gratitud' },
    excited: { emoji: '🤩', label: 'Emocionado/a' },
  } satisfies Record<PublicMemoryEmotion, { emoji: string; label: string }>,
  gallery: {
    photoAlt: (index: number, total: number) => `Foto ${String(index)} de ${String(total)}`,
    videoAlt: (index: number, total: number) => `Video ${String(index)} de ${String(total)}`,
    openPhoto: (index: number, total: number) => `Abrir foto ${String(index)} de ${String(total)}`,
    openVideo: (index: number, total: number) =>
      `Reproducir video ${String(index)} de ${String(total)}`,
    videoBadge: 'Video',
    audioSectionTitle: 'Audios',
    audioLabel: (index: number) => `Audio ${String(index)}`,
    mediaUnavailable: 'No se pudo cargar este archivo',
    emptyTitle: 'Aún no hay fotos en este recuerdo',
    emptyDescription: 'Vuelve más tarde: aparecerán aquí cuando las agreguen',
    loadMore: (remaining: number) => `Mostrar ${String(remaining)} más`,
    loadMoreFallback: 'Mostrar más',
    loadMoreError: 'No pudimos cargar más archivos. Intenta de nuevo.',
  },
  lightbox: {
    ariaLabel: 'Visor de recuerdos',
    close: 'Cerrar visor',
    previous: 'Anterior',
    next: 'Siguiente',
    counter: (current: number, total: number) => `${String(current)} de ${String(total)}`,
  },
  footer: {
    tagline: 'Dandays guarda los recuerdos de tu familia en privado. Tú decides quién ve cada uno.',
    signupCta: 'Crear tu cuenta gratis',
    comingSoonTitle: 'Próximamente',
    pendingLinks: ['Aviso de privacidad', 'Términos'] as const,
  },
  notFound: {
    metaTitle: 'Recuerdo no disponible',
    title: 'Este recuerdo ya no está disponible',
    description:
      'Quien lo compartió desactivó el enlace o el enlace no existe. Si te lo mandó alguien de tu familia, pídele uno nuevo.',
    cta: 'Conocer Dandays',
  },
  error: {
    title: 'No pudimos cargar este recuerdo',
    description: 'Revisa tu conexión e inténtalo de nuevo.',
    rateLimitedDescription: (seconds: number) =>
      `Demasiados intentos seguidos. Podrás volver a intentarlo en ${String(seconds)} s.`,
    retry: 'Reintentar',
  },
  loading: {
    ariaLabel: 'Cargando recuerdo',
  },
} as const
