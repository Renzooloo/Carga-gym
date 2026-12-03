import { dateValue } from './format.js'

export function normalizeExerciseName(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

function exerciseWeight(exercise) {
  const weight = Number(exercise?.weight ?? exercise?.baseWeight ?? exercise?.peso)
  return Number.isFinite(weight) && weight > 0 ? weight : 0
}

export function findLastExerciseWeight(state, name) {
  const target = normalizeExerciseName(name)
  if (!target) return null

  const routines = [...(Array.isArray(state?.routineHistory) ? state.routineHistory : [])]
    .filter((routine) => routine && typeof routine === 'object')
    .sort((a, b) => dateValue(b.archivedAt) - dateValue(a.archivedAt))

  for (const routine of routines) {
    for (const day of routine.days ?? []) {
      for (let index = (day.exercises?.length ?? 0) - 1; index >= 0; index -= 1) {
        const exercise = day.exercises[index]
        if (normalizeExerciseName(exercise?.name) !== target) continue
        const weight = exerciseWeight(exercise)
        if (weight > 0) return weight
      }
    }
  }

  for (const entry of state?.history ?? []) {
    const exercises = entry?.exercises ?? []
    for (let index = exercises.length - 1; index >= 0; index -= 1) {
      const exercise = exercises[index]
      if (normalizeExerciseName(exercise?.name) !== target) continue
      const weight = exerciseWeight(exercise)
      if (weight > 0) return weight
    }
  }

  for (const day of state?.plan?.weeks?.[0]?.days ?? []) {
    for (const exercise of day.exercises ?? []) {
      if (normalizeExerciseName(exercise?.name) !== target) continue
      const weight = exerciseWeight({
        baseWeight: state?.weights?.[exercise.key] ?? exercise.baseWeight,
      })
      if (weight > 0) return weight
    }
  }

  return null
}

export function autofillRoutineWeights(days, state) {
  let filled = 0

  const nextDays = (Array.isArray(days) ? days : []).map((day) => ({
    ...day,
    exercises: (day.exercises ?? []).map((exercise) => {
      const current = Number(exercise?.peso ?? exercise?.weight ?? exercise?.baseWeight)
      if (Number.isFinite(current) && current > 0) return exercise

      const lastWeight = findLastExerciseWeight(state, exercise?.name)
      if (!lastWeight) return exercise

      filled += 1
      return { ...exercise, peso: lastWeight }
    }),
  }))

  return { days: nextDays, filled }
}
