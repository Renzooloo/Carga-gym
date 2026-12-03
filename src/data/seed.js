import { slugify } from '../lib/utils.js'

export const SEED_VERSION = 2

// Las cuatro semanas comparten exactamente la misma rutina: lo que avanza
// sesión a sesión son los días completados y los pesos.
const DAY_TEMPLATES = [
  {
    title: 'Pecho y Tríceps',
    short: 'Pecho',
    exercises: [
      { name: 'Movilidad de cadera en plano elevado', sets: 2, reps: '5/5', weight: 0 },
      {
        name: 'Decúbito dorsal, extensiones alternas con fitball',
        sets: 4,
        reps: '6/6',
        weight: 0,
      },
      {
        name: 'Plancha con movilidad',
        sets: 5,
        reps: '5',
        weight: 0,
        note: 'Tobillos y hombros',
      },
      { name: 'Apertura en poleas sentado', sets: 3, reps: '12', weight: 0 },
      { name: 'Press plano con barra Smith', sets: 3, reps: '10', weight: 0 },
      { name: 'Press inclinado con mancuernas', sets: 3, reps: '6', weight: 0 },
      { name: 'Tríceps en polea parado unilateral', sets: 3, reps: '8/8', weight: 0 },
      { name: 'Banco tríceps', sets: 3, reps: '12', weight: 0 },
      { name: 'Francés con barra W', sets: 3, reps: '10', weight: 0 },
    ],
  },
  {
    title: 'Espalda y Bíceps',
    short: 'Espalda',
    exercises: [
      { name: 'Movilidad de cadera 90/90', sets: 2, reps: '8', weight: 0 },
      {
        name: 'Plancha con rodillas/cadera en flexión + fitball ISO',
        sets: 5,
        reps: '30"',
        weight: 0,
      },
      { name: 'ABS con disco sobre la cabeza', sets: 4, reps: '8', weight: 0 },
      { name: 'Pullover con disco', sets: 3, reps: '10', weight: 0 },
      { name: 'Remo en máquina', sets: 3, reps: '12', weight: 0 },
      {
        name: 'Jalones para dorsales unilaterales en polea alta',
        sets: 3,
        reps: '8/8',
        weight: 0,
      },
      { name: 'Bíceps Scott', sets: 3, reps: '15', weight: 0 },
      { name: 'Bíceps en banco 45°', sets: 3, reps: '10', weight: 0 },
      { name: 'Bíceps con barra en toma invertida', sets: 3, reps: '12', weight: 0 },
    ],
  },
  {
    title: 'Hombros y Piernas',
    short: 'Hombros',
    exercises: [
      { name: 'Movilidad de cadera en plano elevado', sets: 2, reps: '5/5', weight: 0 },
      {
        name: 'Decúbito dorsal, extensiones alternas con fitball',
        sets: 4,
        reps: '6/6',
        weight: 0,
      },
      { name: 'ABS con disco sobre la cabeza', sets: 4, reps: '8', weight: 0 },
      { name: 'Press Arnold', sets: 3, reps: '6', weight: 0 },
      { name: 'Trapecios con polea', sets: 3, reps: '10', weight: 0 },
      { name: 'Elevaciones laterales con mancuernas', sets: 3, reps: '8', weight: 0 },
      { name: 'Extensiones de cuádriceps', sets: 3, reps: '12', weight: 0 },
      { name: 'Estocadas fijas con mancuernas', sets: 3, reps: '5/5', weight: 0 },
      { name: 'Gemelos con mancuernas', sets: 3, reps: '15', weight: 0 },
      { name: 'Femorales en polea parado', sets: 3, reps: '6/6', weight: 0 },
    ],
  },
]

export function createSeedPlan() {
  const plan = {
    weeks: Array.from({ length: 4 }, (_, weekIndex) => {
      const weekId = `semana-${weekIndex + 1}`
      return {
        id: weekId,
        label: `Semana ${weekIndex + 1}`,
        days: DAY_TEMPLATES.map((day, dayIndex) => {
          const dayId = `${weekId}-dia-${dayIndex + 1}`
          return {
            id: dayId,
            title: day.title,
            short: day.short,
            exercises: day.exercises.map((exercise, exerciseIndex) => ({
              id: `${dayId}-ej-${exerciseIndex + 1}`,
              key: slugify(exercise.name),
              name: exercise.name,
              sets: exercise.sets,
              reps: exercise.reps,
              baseWeight: exercise.weight,
              note: exercise.note ?? '',
            })),
          }
        }),
      }
    }),
  }

  return plan
}
