export const landingCopy = {
  meta: {
    title: 'Dandays · Donde vive y permanece lo que más te importa',
    description:
      'Guarda las fotos, videos y audios de tu familia en un solo lugar, ordenados por historias, y decide con quién compartir cada una.',
  },
  header: {
    navLabel: 'Navegación principal',
    howItWorks: 'Cómo funciona',
    privacy: 'Privacidad',
    plans: 'Planes',
    signup: 'Crear cuenta',
    login: 'Iniciar sesión',
  },
  hero: {
    title: 'Donde vive y permanece lo que más te importa',
    subtitle:
      'Guarda las fotos, videos y audios de tu familia en un solo lugar, ordenados por historias, y decide con quién compartir cada una.',
    primaryCta: 'Crear cuenta gratis',
    secondaryCta: 'Ya tengo cuenta · Iniciar sesión',
    microcopy: '1 GB gratis para empezar. Sin tarjeta.',
    cards: {
      christmasTitle: 'Navidad en casa de la abuela',
      christmasMeta: 'Familia · 24 dic 2023',
      matchTitle: 'Campeonato con Águilas Rojas',
      matchPath: ['Futbol', 'Familia', 'Águilas Rojas'],
      matchStats: '12 fotos · 5 comentarios',
      audioTitle: 'Audio de mamá',
      audioMeta: '1:42 · Mundial 86',
      birthdayTitle: 'Cumple de Carmen',
      birthdayMeta: 'Familia · 15 ago 2024',
      birthdayStats: '18 fotos · 3 videos',
    },
  },
  howItWorks: {
    title: 'Los recuerdos de tu familia, juntos y en orden',
    subtitle:
      'Dandays es como un álbum compartido que crece con tu familia: cada quien suma lo suyo y nada se pierde en un chat.',
    items: [
      {
        id: 'branches',
        title: 'Ramas para cada historia',
        text: 'Organiza momentos por temas, viajes o etapas —como Futbol, Familia o Navidad— y crea subramas dentro de cada una.',
      },
      {
        id: 'people',
        title: 'Tu gente, con o sin cuenta',
        text: 'Etiqueta a tus abuelos, primos o amigos en cada recuerdo aunque todavía no tengan cuenta en Dandays.',
      },
      {
        id: 'control',
        title: 'Tú decides quién ve qué',
        text: 'Comparte una rama completa o un recuerdo puntual solo con las personas que elijas, y ajusta el permiso cuando quieras.',
      },
      {
        id: 'onThisDay',
        title: 'Un día como hoy',
        text: 'Vuelve a encontrarte con recuerdos de años anteriores en tu inicio, justo el día en que cumplen aniversario.',
      },
    ],
  },
  privacy: {
    title: 'Privado por defecto. Compartido cuando tú quieras.',
    subtitle:
      'Nadie ve tus recuerdos hasta que tú los compartes. Vincularte con alguien no le da acceso a nada: solo ve lo que le compartes, rama por rama o recuerdo por recuerdo.',
    rows: [
      {
        id: 'private',
        badge: 'Solo tú',
        title: 'Carta para cuando crezcas',
        detail: 'Cada recuerdo nace privado hasta que decidas compartirlo.',
      },
      {
        id: 'inherited',
        badge: 'Heredado de Familia',
        title: 'Domingo en casa de los abuelos',
        detail: 'Al compartir una rama, los recuerdos dentro heredan el mismo permiso.',
      },
      {
        id: 'shared',
        badge: 'Compartido',
        title: 'Viaje a Oaxaca 2024',
        detail:
          'Elige personas específicas para un recuerdo puntual y revoca acceso cuando quieras.',
      },
    ],
    comingSoonNote: 'Cómo cuidamos tu privacidad (Próximamente)',
  },
  steps: {
    title: 'Empieza en tres pasos',
    items: [
      {
        number: '1',
        title: 'Crea tu cuenta',
        text: 'Entra con tu correo. Es gratis.',
      },
      {
        number: '2',
        title: 'Agrega tus primeros recuerdos',
        text: 'Sube fotos, videos o notas de voz y organízalos en ramas.',
      },
      {
        number: '3',
        title: 'Comparte con tu familia',
        text: 'Invita a quienes estuvieron ahí y decide qué puede ver cada persona.',
      },
    ],
  },
  plans: {
    title: 'Empieza gratis y crece con tu familia',
    subtitle:
      'Cambia de plan o cancela cuando quieras. Si dejas de pagar, tus recuerdos se quedan contigo.',
    items: [
      {
        id: 'free',
        name: 'Gratis',
        price: '$0',
        period: 'para siempre',
        badge: null,
        features: ['1 GB de espacio', '1 cuenta', 'Ramas, personas y avisos'],
        cta: 'Crear cuenta gratis',
        featured: false,
      },
      {
        id: 'personal',
        name: 'Personal',
        price: '$49',
        period: 'MXN al mes',
        badge: null,
        features: ['20 GB de espacio', '1 cuenta', 'Espacio extra cuando lo necesites'],
        cta: 'Elegir Personal',
        featured: false,
      },
      {
        id: 'family',
        name: 'Familiar',
        price: '$99',
        period: 'MXN al mes',
        badge: 'Para tu familia',
        features: [
          '100 GB compartidos',
          'Hasta 4 cuentas',
          'Cada quien con sus recuerdos privados',
        ],
        cta: 'Elegir Familiar',
        featured: true,
      },
    ],
    footnote: 'Precios de lanzamiento en pesos mexicanos, IVA incluido.',
  },
  closing: {
    title: 'Lo que hoy vives, mañana es un recuerdo',
    subtitle: 'Crea tu cuenta y guarda tu primer recuerdo en un minuto.',
    primaryCta: 'Crear cuenta gratis',
    secondaryCta: 'Iniciar sesión',
  },
  footer: {
    comingSoonTitle: 'Próximamente',
    pendingLinks: ['Aviso de privacidad', 'Términos', 'Ayuda', 'Contacto'],
    copyright: '© 2026 Dandays',
  },
} as const
