// Catálogo base de ejercicios comunes de gimnasio en español.
// El grupo se usa para completar el bloque cuando todavía está vacío.
export const EXERCISES_CATALOG = [
  // Pecho
  { name: 'Press banca con barra', group: 'Pecho' },
  { name: 'Press banca con mancuernas', group: 'Pecho' },
  { name: 'Press inclinado con barra', group: 'Pecho' },
  { name: 'Press inclinado con mancuernas', group: 'Pecho' },
  { name: 'Press declinado con barra', group: 'Pecho' },
  { name: 'Aperturas planas con mancuernas', group: 'Pecho' },
  { name: 'Aperturas inclinadas con mancuernas', group: 'Pecho' },
  { name: 'Aperturas en polea', group: 'Pecho' },
  { name: 'Fondos en paralelas para pecho', group: 'Pecho' },
  { name: 'Pec deck', group: 'Pecho' },
  { name: 'Press en máquina', group: 'Pecho' },
  { name: 'Pullover con mancuerna', group: 'Pecho' },

  // Espalda
  { name: 'Remo con barra', group: 'Espalda' },
  { name: 'Remo con mancuerna', group: 'Espalda' },
  { name: 'Remo en punta', group: 'Espalda' },
  { name: 'Remo en máquina', group: 'Espalda' },
  { name: 'Remo en polea baja', group: 'Espalda' },
  { name: 'Jalón al pecho', group: 'Espalda' },
  { name: 'Jalón tras nuca', group: 'Espalda' },
  { name: 'Dominadas', group: 'Espalda' },
  { name: 'Dominadas asistidas', group: 'Espalda' },
  { name: 'Pullover en polea alta', group: 'Espalda' },
  { name: 'Peso muerto convencional', group: 'Espalda' },
  { name: 'Remo con barra T', group: 'Espalda' },

  // Piernas
  { name: 'Sentadilla con barra', group: 'Piernas' },
  { name: 'Sentadilla frontal', group: 'Piernas' },
  { name: 'Prensa de piernas', group: 'Piernas' },
  { name: 'Extensiones de cuádriceps', group: 'Piernas' },
  { name: 'Curl femoral tumbado', group: 'Piernas' },
  { name: 'Curl femoral sentado', group: 'Piernas' },
  { name: 'Peso muerto rumano', group: 'Piernas' },
  { name: 'Zancadas con mancuernas', group: 'Piernas' },
  { name: 'Estocadas fijas con mancuernas', group: 'Piernas' },
  { name: 'Sentadilla búlgara', group: 'Piernas' },
  { name: 'Elevación de gemelos de pie', group: 'Piernas' },
  { name: 'Elevación de gemelos sentado', group: 'Piernas' },
  { name: 'Hip thrust', group: 'Piernas' },
  { name: 'Abductores en máquina', group: 'Piernas' },
  { name: 'Aductores en máquina', group: 'Piernas' },

  // Hombros
  { name: 'Press militar con barra', group: 'Hombros' },
  { name: 'Press militar con mancuernas', group: 'Hombros' },
  { name: 'Press Arnold', group: 'Hombros' },
  { name: 'Elevaciones laterales con mancuernas', group: 'Hombros' },
  { name: 'Elevaciones laterales en polea', group: 'Hombros' },
  { name: 'Elevaciones frontales', group: 'Hombros' },
  { name: 'Pájaros con mancuernas', group: 'Hombros' },
  { name: 'Face pull', group: 'Hombros' },
  { name: 'Trapecios con mancuernas', group: 'Hombros' },
  { name: 'Trapecios con polea', group: 'Hombros' },
  { name: 'Press en máquina de hombros', group: 'Hombros' },
  { name: 'Remo al mentón', group: 'Hombros' },

  // Bíceps
  { name: 'Curl con barra', group: 'Bíceps' },
  { name: 'Curl con barra Z', group: 'Bíceps' },
  { name: 'Curl alterno con mancuernas', group: 'Bíceps' },
  { name: 'Curl martillo', group: 'Bíceps' },
  { name: 'Curl concentrado', group: 'Bíceps' },
  { name: 'Bíceps Scott', group: 'Bíceps' },
  { name: 'Bíceps en banco inclinado', group: 'Bíceps' },
  { name: 'Curl en polea baja', group: 'Bíceps' },
  { name: 'Curl en polea alta', group: 'Bíceps' },
  { name: 'Curl con banda', group: 'Bíceps' },
  { name: 'Curl inverso con barra', group: 'Bíceps' },
  { name: 'Curl predicador en máquina', group: 'Bíceps' },

  // Tríceps
  { name: 'Extensión de tríceps en polea', group: 'Tríceps' },
  { name: 'Extensión de tríceps con cuerda', group: 'Tríceps' },
  { name: 'Tríceps francés', group: 'Tríceps' },
  { name: 'Tríceps francés unilateral', group: 'Tríceps' },
  { name: 'Fondos en banco', group: 'Tríceps' },
  { name: 'Fondos en paralelas', group: 'Tríceps' },
  { name: 'Press cerrado', group: 'Tríceps' },
  { name: 'Patada de tríceps', group: 'Tríceps' },
  { name: 'Extensión sobre la cabeza con mancuerna', group: 'Tríceps' },
  { name: 'Tríceps en máquina', group: 'Tríceps' },
  { name: 'Press francés con barra Z', group: 'Tríceps' },
  { name: 'Tríceps con banda', group: 'Tríceps' },

  // Abdomen
  { name: 'Crunch abdominal', group: 'Abdomen' },
  { name: 'Crunch en polea', group: 'Abdomen' },
  { name: 'Plancha', group: 'Abdomen' },
  { name: 'Plancha lateral', group: 'Abdomen' },
  { name: 'Elevación de piernas colgado', group: 'Abdomen' },
  { name: 'Elevación de piernas en banco', group: 'Abdomen' },
  { name: 'Rodillo abdominal', group: 'Abdomen' },
  { name: 'Russian twist', group: 'Abdomen' },
  { name: 'Toques al talón', group: 'Abdomen' },
  { name: 'Bicicleta abdominal', group: 'Abdomen' },
  { name: 'V-ups', group: 'Abdomen' },
  { name: 'Abdominal con disco', group: 'Abdomen' },

  // Cardio
  { name: 'Bicicleta fija', group: 'Cardio' },
  { name: 'Cinta caminata', group: 'Cardio' },
  { name: 'Cinta trote', group: 'Cardio' },
  { name: 'Elíptica', group: 'Cardio' },
  { name: 'Remo ergómetro', group: 'Cardio' },
  { name: 'Escaladora', group: 'Cardio' },
  { name: 'Saltar la cuerda', group: 'Cardio' },
  { name: 'Burpees', group: 'Cardio' },
  { name: 'Mountain climbers', group: 'Cardio' },
  { name: 'Natación', group: 'Cardio' },
  { name: 'Sprints', group: 'Cardio' },
  { name: 'Jumping jacks', group: 'Cardio' },
]

export const CARDIO_CATALOG = [
  { name: 'Bicicleta fija', group: 'Cardio' },
  { name: 'Bici con oposición', group: 'Cardio' },
  { name: 'Cinta (caminata inclinada)', group: 'Cardio' },
  { name: 'Cinta (trote / running)', group: 'Cardio' },
  { name: 'Elíptico', group: 'Cardio' },
  { name: 'Remo ergómetro', group: 'Cardio' },
  { name: 'Escaladora', group: 'Cardio' },
  { name: 'Saltar la soga', group: 'Cardio' },
  { name: 'Caminata al aire libre', group: 'Cardio' },
]

export function normalizeCatalogText(value = '') {
  return String(value)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

export function collectUserExercises(state) {
  const exercises = new Map()
  state?.plan?.weeks?.[0]?.days?.forEach((day) => {
    day.exercises.forEach((exercise) => {
      const key = normalizeCatalogText(exercise.name)
      if (!key || exercises.has(key)) return
      exercises.set(key, {
        name: exercise.name,
        group: exercise.bloque || '',
      })
    })
  })
  return [...exercises.values()]
}

export function collectUserCardio(state) {
  const cardio = new Map()
  const history = Array.isArray(state?.history) ? state.history : []

  history.forEach((entry) => {
    const name = String(entry?.cardio?.type ?? '').trim()
    if (!name) return
    const key = normalizeCatalogText(name)
    if (!key || cardio.has(key)) return
    cardio.set(key, { name, group: 'Cardio' })
  })

  return [...cardio.values()]
}

export function searchCardio(query, userCardio = []) {
  const needle = normalizeCatalogText(query)
  if (!needle) return []

  const merged = [...userCardio, ...CARDIO_CATALOG]
  const byKey = new Map()

  merged.forEach((cardio) => {
    const key = normalizeCatalogText(cardio.name)
    if (!key) return
    const existing = byKey.get(key)
    if (!existing) {
      byKey.set(key, { ...cardio })
    } else if (!existing.group && cardio.group) {
      existing.group = cardio.group
    }
  })

  return [...byKey.values()]
    .filter((cardio) => normalizeCatalogText(cardio.name).includes(needle))
    .sort((a, b) => {
      const aStarts = normalizeCatalogText(a.name).startsWith(needle) ? 0 : 1
      const bStarts = normalizeCatalogText(b.name).startsWith(needle) ? 0 : 1
      return aStarts - bStarts || a.name.localeCompare(b.name, 'es')
    })
    .slice(0, 9)
}

export function searchExercises(query, userExercises = []) {
  const needle = normalizeCatalogText(query)
  if (!needle) return []

  const merged = [...userExercises, ...EXERCISES_CATALOG]
  const byKey = new Map()

  merged.forEach((exercise) => {
    const key = normalizeCatalogText(exercise.name)
    if (!key) return
    const existing = byKey.get(key)
    if (!existing) {
      byKey.set(key, { ...exercise })
    } else if (!existing.group && exercise.group) {
      existing.group = exercise.group
    }
  })

  return [...byKey.values()]
    .filter((exercise) => normalizeCatalogText(exercise.name).includes(needle))
    .sort((a, b) => {
      const aStarts = normalizeCatalogText(a.name).startsWith(needle) ? 0 : 1
      const bStarts = normalizeCatalogText(b.name).startsWith(needle) ? 0 : 1
      return aStarts - bStarts || a.name.localeCompare(b.name, 'es')
    })
    .slice(0, 9)
}

export default EXERCISES_CATALOG
