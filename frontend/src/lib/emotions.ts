export type EmotionFamilyKey = 'joy' | 'sadness' | 'fear' | 'anger' | 'social'

export type EmotionSlug =
  | 'alegria'
  | 'entusiasmo'
  | 'euforia'
  | 'gratitud'
  | 'alivio'
  | 'serenidad'
  | 'orgullo'
  | 'plenitud'
  | 'ternura'
  | 'optimismo'
  | 'tristeza'
  | 'melancolia'
  | 'nostalgia'
  | 'desilusion'
  | 'pena'
  | 'duelo'
  | 'soledad'
  | 'desanimo'
  | 'abatimiento'
  | 'resignacion'
  | 'miedo'
  | 'panico'
  | 'ansiedad'
  | 'angustia'
  | 'nerviosismo'
  | 'inseguridad'
  | 'vulnerabilidad'
  | 'desconfianza'
  | 'terror'
  | 'inquietud'
  | 'enojo'
  | 'frustracion'
  | 'irritacion'
  | 'rencor'
  | 'resentimiento'
  | 'indignacion'
  | 'furia'
  | 'desprecio'
  | 'asco'
  | 'envidia'
  | 'verguenza'
  | 'culpa'
  | 'remordimiento'
  | 'celos'
  | 'empatia'
  | 'compasion'
  | 'admiracion'
  | 'asombro'
  | 'confusion'
  | 'apatia'

export type EmotionCatalogItem = {
  readonly slug: EmotionSlug
  readonly family: EmotionFamilyKey
  readonly label: string
  readonly description: string
}

export type EmotionFamily = {
  readonly key: EmotionFamilyKey
  readonly label: string
  readonly emoji: string
  readonly items: readonly EmotionCatalogItem[]
}

export const MEMORY_EMOTIONS_MAX_COUNT = 5

export const EMOTION_FAMILIES: readonly EmotionFamily[] = [
  {
    key: 'joy',
    label: 'Alegría y bienestar',
    emoji: '😊',
    items: [
      {
        slug: 'alegria',
        family: 'joy',
        label: 'Alegría',
        description: 'Placer y energía positiva ante algo bueno.',
      },
      {
        slug: 'entusiasmo',
        family: 'joy',
        label: 'Entusiasmo',
        description: 'Alegría con anticipación y ganas de actuar.',
      },
      {
        slug: 'euforia',
        family: 'joy',
        label: 'Euforia',
        description: 'Felicidad muy intensa y desbordante.',
      },
      {
        slug: 'gratitud',
        family: 'joy',
        label: 'Gratitud',
        description: 'Reconocimiento cálido por lo recibido.',
      },
      {
        slug: 'alivio',
        family: 'joy',
        label: 'Alivio',
        description: 'Calma repentina cuando pasa un peligro o tensión.',
      },
      {
        slug: 'serenidad',
        family: 'joy',
        label: 'Serenidad',
        description: 'Paz tranquila, sin prisa ni sobresaltos.',
      },
      {
        slug: 'orgullo',
        family: 'joy',
        label: 'Orgullo',
        description: 'Satisfacción por un logro propio o cercano.',
      },
      {
        slug: 'plenitud',
        family: 'joy',
        label: 'Plenitud',
        description: 'Sensación de estar completo y en equilibrio.',
      },
      {
        slug: 'ternura',
        family: 'joy',
        label: 'Ternura',
        description: 'Afecto suave y protector.',
      },
      {
        slug: 'optimismo',
        family: 'joy',
        label: 'Optimismo',
        description: 'Confianza en que algo saldrá bien.',
      },
    ],
  },
  {
    key: 'sadness',
    label: 'Tristeza y melancolía',
    emoji: '😢',
    items: [
      {
        slug: 'tristeza',
        family: 'sadness',
        label: 'Tristeza',
        description: 'Dolor emocional ante una pérdida o decepción.',
      },
      {
        slug: 'melancolia',
        family: 'sadness',
        label: 'Melancolía',
        description: 'Tristeza suave, reflexiva o nostálgica.',
      },
      {
        slug: 'nostalgia',
        family: 'sadness',
        label: 'Nostalgia',
        description: 'Mezcla de cariño y pena al recordar el pasado.',
      },
      {
        slug: 'desilusion',
        family: 'sadness',
        label: 'Desilusión',
        description: 'Tristeza cuando la realidad no cumple lo esperado.',
      },
      {
        slug: 'pena',
        family: 'sadness',
        label: 'Pena / Aflicción',
        description: 'Pesar profundo y silencioso.',
      },
      {
        slug: 'duelo',
        family: 'sadness',
        label: 'Duelo',
        description: 'Proceso emocional intenso tras una pérdida importante.',
      },
      {
        slug: 'soledad',
        family: 'sadness',
        label: 'Soledad',
        description: 'Sensación de desconexión emocional, incluso acompañado.',
      },
      {
        slug: 'desanimo',
        family: 'sadness',
        label: 'Desánimo',
        description: 'Falta de fuerza o motivación para seguir.',
      },
      {
        slug: 'abatimiento',
        family: 'sadness',
        label: 'Abatimiento',
        description: 'Tristeza pesada que apaga el cuerpo y la mente.',
      },
      {
        slug: 'resignacion',
        family: 'sadness',
        label: 'Resignación',
        description: 'Aceptación pasiva y triste de algo que no cambia.',
      },
    ],
  },
  {
    key: 'fear',
    label: 'Miedo y ansiedad',
    emoji: '😰',
    items: [
      {
        slug: 'miedo',
        family: 'fear',
        label: 'Miedo',
        description: 'Alerta ante una amenaza real o percibida.',
      },
      {
        slug: 'panico',
        family: 'fear',
        label: 'Pánico',
        description: 'Miedo súbito y extremo que dificulta pensar.',
      },
      {
        slug: 'ansiedad',
        family: 'fear',
        label: 'Ansiedad',
        description: 'Preocupación persistente por algo incierto o futuro.',
      },
      {
        slug: 'angustia',
        family: 'fear',
        label: 'Angustia',
        description: 'Opresión intensa en el pecho o la mente por temor.',
      },
      {
        slug: 'nerviosismo',
        family: 'fear',
        label: 'Nerviosismo',
        description: 'Inquietud leve o moderada antes de un reto.',
      },
      {
        slug: 'inseguridad',
        family: 'fear',
        label: 'Inseguridad',
        description: 'Duda sobre el propio valor o capacidad.',
      },
      {
        slug: 'vulnerabilidad',
        family: 'fear',
        label: 'Vulnerabilidad',
        description: 'Sensación de estar expuesto o sin defensa.',
      },
      {
        slug: 'desconfianza',
        family: 'fear',
        label: 'Desconfianza / Recelo',
        description: 'Alerta ante una posible traición o engaño.',
      },
      {
        slug: 'terror',
        family: 'fear',
        label: 'Terror',
        description: 'Miedo paralizante.',
      },
      {
        slug: 'inquietud',
        family: 'fear',
        label: 'Inquietud',
        description: 'Malestar sutil de que algo no está bien.',
      },
    ],
  },
  {
    key: 'anger',
    label: 'Ira y frustración',
    emoji: '😠',
    items: [
      {
        slug: 'enojo',
        family: 'anger',
        label: 'Enojo / Ira',
        description: 'Reacción de defensa ante algo que consideras injusto o dañino.',
      },
      {
        slug: 'frustracion',
        family: 'anger',
        label: 'Frustración',
        description: 'Enojo mezclado con impotencia cuando algo se bloquea.',
      },
      {
        slug: 'irritacion',
        family: 'anger',
        label: 'Irritación',
        description: 'Molestia rápida y acumulativa por detalles pequeños.',
      },
      {
        slug: 'rencor',
        family: 'anger',
        label: 'Rencor',
        description: 'Enojo guardado en el tiempo por una herida no resuelta.',
      },
      {
        slug: 'resentimiento',
        family: 'anger',
        label: 'Resentimiento',
        description: 'Amargura persistente por sentirse tratado injustamente.',
      },
      {
        slug: 'indignacion',
        family: 'anger',
        label: 'Indignación',
        description: 'Enojo moral ante un abuso o injusticia.',
      },
      {
        slug: 'furia',
        family: 'anger',
        label: 'Furia / Rabia',
        description: 'Ira explosiva y muy difícil de contener.',
      },
      {
        slug: 'desprecio',
        family: 'anger',
        label: 'Desprecio',
        description: 'Rechazo frío mezclado con sensación de superioridad.',
      },
      {
        slug: 'asco',
        family: 'anger',
        label: 'Asco / Repugnancia',
        description: 'Rechazo físico o moral muy marcado.',
      },
      {
        slug: 'envidia',
        family: 'anger',
        label: 'Envidia',
        description: 'Malestar al desear lo que otro tiene.',
      },
    ],
  },
  {
    key: 'social',
    label: 'Sociales y de vínculo',
    emoji: '🤝',
    items: [
      {
        slug: 'verguenza',
        family: 'social',
        label: 'Vergüenza',
        description: 'Sensación de ser defectuoso o estar expuesto ante otros.',
      },
      {
        slug: 'culpa',
        family: 'social',
        label: 'Culpa',
        description: 'Malestar por haber hecho algo que crees incorrecto.',
      },
      {
        slug: 'remordimiento',
        family: 'social',
        label: 'Remordimiento',
        description: 'Culpa profunda con deseo de reparar el daño.',
      },
      {
        slug: 'celos',
        family: 'social',
        label: 'Celos',
        description: 'Temor a perder el afecto o lugar que tienes ante alguien.',
      },
      {
        slug: 'empatia',
        family: 'social',
        label: 'Empatía',
        description: 'Capacidad de sentir o comprender lo que otro vive.',
      },
      {
        slug: 'compasion',
        family: 'social',
        label: 'Compasión',
        description: 'Empatía acompañada del deseo de ayudar.',
      },
      {
        slug: 'admiracion',
        family: 'social',
        label: 'Admiración',
        description: 'Respeto e inspiración hacia alguien o algo.',
      },
      {
        slug: 'asombro',
        family: 'social',
        label: 'Asombro',
        description: 'Sorpresa profunda que te hace sentir pequeño ante lo grande.',
      },
      {
        slug: 'confusion',
        family: 'social',
        label: 'Confusión',
        description: 'Desorientación al no entender qué pasa o qué sientes.',
      },
      {
        slug: 'apatia',
        family: 'social',
        label: 'Apatía',
        description: 'Falta total de interés, energía o respuesta emocional.',
      },
    ],
  },
]

const EMOTION_BY_SLUG: Readonly<Record<string, EmotionCatalogItem>> = Object.fromEntries(
  EMOTION_FAMILIES.flatMap((family) => family.items.map((item) => [item.slug, item])),
)

export function getEmotionItem(slug: string): EmotionCatalogItem | null {
  return EMOTION_BY_SLUG[slug] ?? null
}
