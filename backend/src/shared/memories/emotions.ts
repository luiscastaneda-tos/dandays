export const MEMORY_EMOTIONS = [
  'alegria',
  'entusiasmo',
  'euforia',
  'gratitud',
  'alivio',
  'serenidad',
  'orgullo',
  'plenitud',
  'ternura',
  'optimismo',
  'tristeza',
  'melancolia',
  'nostalgia',
  'desilusion',
  'pena',
  'duelo',
  'soledad',
  'desanimo',
  'abatimiento',
  'resignacion',
  'miedo',
  'panico',
  'ansiedad',
  'angustia',
  'nerviosismo',
  'inseguridad',
  'vulnerabilidad',
  'desconfianza',
  'terror',
  'inquietud',
  'enojo',
  'frustracion',
  'irritacion',
  'rencor',
  'resentimiento',
  'indignacion',
  'furia',
  'desprecio',
  'asco',
  'envidia',
  'verguenza',
  'culpa',
  'remordimiento',
  'celos',
  'empatia',
  'compasion',
  'admiracion',
  'asombro',
  'confusion',
  'apatia',
] as const

export type MemoryEmotion = (typeof MEMORY_EMOTIONS)[number]

export const MEMORY_EMOTIONS_MAX_COUNT = 5

const EMOTION_SET = new Set<string>(MEMORY_EMOTIONS)

export function isMemoryEmotion(value: string): value is MemoryEmotion {
  return EMOTION_SET.has(value)
}

export function sanitizeMemoryEmotions(values: readonly string[]): MemoryEmotion[] {
  const unique: MemoryEmotion[] = []
  for (const value of values) {
    if (isMemoryEmotion(value) && !unique.includes(value)) {
      unique.push(value)
      if (unique.length >= MEMORY_EMOTIONS_MAX_COUNT) {
        break
      }
    }
  }
  return unique
}
