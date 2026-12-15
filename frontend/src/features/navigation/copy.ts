export const navigationCopy = {
  mainNavLabel: 'Navegación principal',
  mobileNavLabel: 'Navegación inferior',
  soon: 'Próximamente',
  collapseSidebar: 'Contraer menú',
  expandSidebar: 'Expandir menú',
  items: {
    home: 'Hoy',
    persons: 'Personas',
    memories: 'Recuerdos',
    you: 'Tú',
  },
  accountMenu: {
    triggerLabel: 'Abrir menú de cuenta',
    closeLabel: 'Cerrar menú de cuenta',
    planPrefix: 'Plan',
    upgrade: 'Mejorar',
    storageUsage: (used: string, limit: string) => `${used} de ${limit} usados`,
    profile: 'Mi perfil',
    security: 'Cuenta y seguridad',
    privacy: 'Privacidad',
    billing: 'Membresía y pagos',
    help: 'Ayuda',
    feedback: 'Dejar un comentario',
    signOut: 'Cerrar sesión',
  },
  accountSections: {
    backToProfile: 'Volver a Mi perfil',
    buildingSuffix: 'Estamos construyendo esta sección.',
    security: {
      title: 'Cuenta y seguridad',
      description: 'Aquí podrás cambiar tu correo y tu contraseña.',
    },
    privacy: {
      title: 'Privacidad',
      description: 'Aquí podrás decidir quién te encuentra y quién te manda solicitudes.',
    },
    billing: {
      title: 'Membresía y pagos',
      description: 'Aquí podrás ver tu plan, tu espacio y mejorar tu membresía.',
    },
    help: {
      title: 'Ayuda',
      description: 'Aquí encontrarás respuestas a las dudas más comunes.',
    },
    feedback: {
      title: 'Dejar un comentario',
      description: 'Aquí podrás contarnos qué mejorar de Dandays.',
    },
  },
} as const
