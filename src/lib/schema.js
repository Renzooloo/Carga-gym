import { clamp, isFiniteNumber, roundTo, slugify, titleParts, uid } from './utils.js'
import {
  DEFAULT_REST_SECONDS,
  DEFAULT_THEME,
  normalizeRestSeconds,
  normalizeTheme,
} from './preferences.js'

const MAX_WEEKS = 4
export const MAX_DAYS = 6

function fail(message) {
  throw new Error(message)
}

function text(value, maxLength = 80, fallback = '') {
  if (value === null || value === undefined) return fallback
  return String(value).trim().slice(0, maxLength) || fallback
}

function safeId(value, prefix, seen) {
  let id = text(value, 100)
  if (!id) id = uid(prefix)
  while (seen.has(id)) id = uid(prefix)
  seen.add(id)
  return id
}

function number(value, fallback = 0, min = -Infinity, max = Infinity) {
  const parsed = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(parsed)) return fallback
  return clamp(parsed, min, max)
}

function normalizeExercise(raw, seenIds) {
  if (!raw || typeof raw !== 'object') fail('Hay un ejercicio con formato inválido.')

  const name = text(raw.name, 80)
  if (!name) fail('Hay un ejercicio sin nombre.')

  const id = safeId(raw.id, 'ejercicio', seenIds)
  const key = text(raw.key, 80) || slugify(name)
  const sets = Math.round(number(raw.sets, 3, 1, 20))
  const reps = text(raw.reps, 24, '10')
  const baseWeight = roundTo(number(raw.baseWeight ?? raw.weight, 0, 0, 500), 2)
  const note = text(raw.note, 500)
  const bloque = text(raw.bloque, 40)

  return { id, key, name, sets, reps, baseWeight, note, bloque }
}

function normalizeDay(raw, fallbackId, seenIds) {
  if (!raw || typeof raw !== 'object') fail('Hay un día con formato inválido.')
  const title = text(raw.title, 60, 'Día de entrenamiento')
  const short = text(raw.short, 18) || titleParts(title)[0].slice(0, 18)
  const id = safeId(raw.id || fallbackId, 'dia', seenIds)
  const exercises = Array.isArray(raw.exercises)
    ? raw.exercises.map((exercise) => normalizeExercise(exercise, seenIds))
    : []

  return { id, title, short, exercises }
}

function normalizePlan(raw) {
  if (!raw || !Array.isArray(raw.weeks)) fail('El respaldo no tiene una planificación válida.')
  if (raw.weeks.length !== MAX_WEEKS) {
    fail(`La planificación debe tener ${MAX_WEEKS} semanas.`)
  }

  const seenIds = new Set()
  const weeks = raw.weeks.map((rawWeek, weekIndex) => {
    if (!rawWeek || !Array.isArray(rawWeek.days)) fail('Hay una semana con formato inválido.')
    if (rawWeek.days.length > MAX_DAYS) {
      fail(`Cada semana puede tener hasta ${MAX_DAYS} días.`)
    }

    const weekId = safeId(rawWeek.id, 'semana', seenIds)
    const days = rawWeek.days.map((rawDay, dayIndex) =>
      normalizeDay(rawDay, `${weekId}-dia-${dayIndex + 1}`, seenIds),
    )

    return {
      id: weekId,
      label: text(rawWeek.label, 30, `Semana ${weekIndex + 1}`),
      days,
    }
  })

  return { weeks }
}

function normalizeWeekClears(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {}
  const clears = {}

  Object.entries(raw).forEach(([key, value]) => {
    const cleanKey = text(key, 40)
    const timestamp = Number(value)
    if (cleanKey && Number.isFinite(timestamp) && timestamp > 0) {
      clears[cleanKey] = timestamp
    }
  })

  return clears
}

function normalizeStartedAt(value, fallback) {
  const timestamp =
    typeof value === 'number' ? value : Date.parse(String(value ?? ''))
  if (Number.isFinite(timestamp) && timestamp > 0) {
    return new Date(timestamp).toISOString()
  }
  return new Date(fallback).toISOString()
}

function normalizeWeights(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {}
  const weights = {}

  Object.entries(raw).forEach(([key, value]) => {
    const cleanKey = text(key, 80)
    const parsed = typeof value === 'number' ? value : Number(value)
    if (cleanKey && Number.isFinite(parsed)) {
      weights[cleanKey] = roundTo(clamp(parsed, 0, 500), 2)
    }
  })

  return weights
}

function normalizeCardio(raw) {
  const source = raw && typeof raw === 'object' ? raw : {}
  const minutes = Math.max(0, Math.round(number(source.minutes, 0, 0, 1440)))
  const seconds = Math.max(
    0,
    Math.round(number(source.seconds, minutes * 60, 0, 86400)),
  )
  return {
    enabled: Boolean(source.enabled),
    done: Boolean(source.done),
    type: text(source.type, 40),
    minutes,
    seconds,
  }
}

function optionalTimestamp(value) {
  const timestamp = Number(value)
  return Number.isFinite(timestamp) && timestamp > 0 ? timestamp : null
}

function normalizeHistoryEntry(raw) {
  if (!raw || typeof raw !== 'object') return null
  const startedAt = Number(raw.startedAt)
  const endedAt = Number(raw.endedAt)
  if (!Number.isFinite(startedAt) || !Number.isFinite(endedAt)) return null

  const total = Math.max(0, Math.round(number(raw.total, 0, 0, 500)))
  const done = Math.max(0, Math.round(number(raw.done, 0, 0, 500)))
  const skipped = Math.max(0, Math.round(number(raw.skipped, 0, 0, 500)))

  return {
    id: text(raw.id, 100) || uid('sesion'),
    month: Math.max(1, Math.round(number(raw.month, 1, 1, 999))),
    week: Math.round(number(raw.week, 0, 0, MAX_WEEKS - 1)),
    day: Math.round(number(raw.day, 0, 0, MAX_DAYS - 1)),
    dayTitle: text(raw.dayTitle, 60, 'Entrenamiento'),
    startedAt,
    endedAt,
    duration: Math.max(0, number(raw.duration, endedAt - startedAt, 0, 60 * 60 * 24 * 7)),
    total,
    done,
    skipped,
    note: text(raw.note, 240),
    cardio: normalizeCardio(raw.cardio),
    exercises: Array.isArray(raw.exercises)
      ? raw.exercises.slice(0, 50).map((exercise) => ({
          key: text(exercise?.key, 80) || slugify(text(exercise?.name, 80)),
          name: text(exercise?.name, 80),
          sets: Math.round(number(exercise?.sets, 0, 0, 20)),
          reps: text(exercise?.reps, 24),
          weight: roundTo(number(exercise?.weight, 0, 0, 500), 2),
          status: ['done', 'skipped'].includes(exercise?.status) ? exercise.status : 'pending',
        }))
      : [],
  }
}

function normalizeSession(raw, plan, { cardioEnabled = false } = {}) {
  if (!raw || typeof raw !== 'object') return null

  const seenIds = new Set()
  let snapshot
  try {
    snapshot = normalizeDay(raw.snapshot, 'sesion-dia', seenIds)
  } catch {
    return null
  }

  if (!snapshot.exercises.length) return null

  const startedAt = Number(raw.startedAt)
  if (!Number.isFinite(startedAt) || startedAt <= 0) return null

  const validIds = new Set(snapshot.exercises.map((exercise) => exercise.id))
  const status = {}
  if (raw.status && typeof raw.status === 'object') {
    Object.entries(raw.status).forEach(([id, value]) => {
      if (validIds.has(id) && (value === 'done' || value === 'skipped')) {
        status[id] = value
      }
    })
  }

  const week = Math.round(number(raw.week, 0, 0, plan.weeks.length - 1))
  const day = Math.round(number(raw.day, 0, 0, MAX_DAYS - 1))
  const activeId = validIds.has(raw.activeId) ? raw.activeId : snapshot.exercises[0].id
  const returnId =
    validIds.has(raw.returnId) && raw.returnId !== activeId && status[raw.returnId] !== 'done'
      ? raw.returnId
      : null
  const cardioMinutes = Math.max(
    0,
    Math.round(number(raw.cardioMinutes, 0, 0, 1440)),
  )
  const cardioSeconds = Math.max(
    0,
    Math.round(number(raw.cardioSeconds, cardioMinutes * 60, 0, 86400)),
  )
  const cardioAccumulatedMs = Math.max(
    0,
    number(
      raw.cardioAccumulatedMs,
      Math.max(cardioSeconds, cardioMinutes * 60) * 1000,
      0,
      86400000,
    ),
  )

  return {
    startedAt,
    workoutStartedAt:
      optionalTimestamp(raw.workoutStartedAt) ?? startedAt,
    month: Math.max(1, Math.round(number(raw.month, 1, 1, 999))),
    week,
    day,
    activeId,
    returnId,
    status,
    note: text(raw.note, 240),
    cardioEnabled:
      raw.cardioEnabled === undefined
        ? Boolean(cardioEnabled)
        : Boolean(raw.cardioEnabled),
    cardioDone: Boolean(raw.cardioDone),
    cardioType: text(raw.cardioType, 40),
    cardioMinutes,
    cardioSeconds,
    cardioStartedAt: optionalTimestamp(raw.cardioStartedAt),
    cardioAccumulatedMs,
    restStartedAt: optionalTimestamp(raw.restStartedAt),
    restEndsAt: optionalTimestamp(raw.restEndsAt),
    snapshot,
  }
}

function normalizePreferences(raw) {
  const source = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}
  return {
    theme: normalizeTheme(source.theme ?? DEFAULT_THEME),
    restSeconds: normalizeRestSeconds(
      source.restSeconds ?? source.rest ?? DEFAULT_REST_SECONDS,
    ),
  }
}

function normalizeCyclePrompt(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null

  const completedAt = Number(raw.completedAt)

  return {
    month: Math.max(1, Math.round(number(raw.month, 1, 1, 999))),
    week: Math.round(number(raw.week, MAX_WEEKS - 1, 0, MAX_WEEKS - 1)),
    totalWeeks: Math.max(
      1,
      Math.round(number(raw.totalWeeks, MAX_WEEKS, 1, MAX_WEEKS)),
    ),
    daysCount: Math.max(0, Math.round(number(raw.daysCount, 0, 0, MAX_DAYS))),
    sessions: Math.max(0, Math.round(number(raw.sessions, 0, 0, 500))),
    completedAt: Number.isFinite(completedAt) && completedAt > 0
      ? completedAt
      : Date.now(),
    dismissed: Boolean(raw.dismissed),
  }
}

const ROUTINE_MONTHS = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
]

function routineLabelForDate(at) {
  const date = new Date(at)
  if (Number.isNaN(date.getTime())) return 'Rutina archivada'
  return `Rutina · ${ROUTINE_MONTHS[date.getMonth()]} ${date.getFullYear()}`
}

function timestampFor(value, fallback = Date.now()) {
  const timestamp =
    typeof value === 'number' ? value : Date.parse(String(value ?? ''))
  return Number.isFinite(timestamp) && timestamp > 0 ? timestamp : fallback
}

function normalizeRoutineHistoryEntry(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null

  const rawDays = Array.isArray(raw.days) ? raw.days.slice(0, MAX_DAYS) : []
  const seenIds = new Set()
  const days = rawDays
    .map((rawDay, dayIndex) => {
      try {
        const day = normalizeDay(rawDay, `archivo-dia-${dayIndex + 1}`, seenIds)
        const rawExercises = Array.isArray(rawDay.exercises) ? rawDay.exercises : []

        return {
          ...day,
          name: day.title,
          exercises: day.exercises.map((exercise, exerciseIndex) => {
            const rawExercise = rawExercises[exerciseIndex] ?? {}
            const weight = roundTo(
              number(rawExercise.weight ?? exercise.baseWeight, exercise.baseWeight, 0, 500),
              2,
            )
            const notes = text(
              rawExercise.notes ?? rawExercise.note ?? exercise.note,
              500,
            )
            return {
              ...exercise,
              baseWeight: weight,
              weight,
              notes,
              note: notes,
            }
          }),
        }
      } catch {
        return null
      }
    })
    .filter(Boolean)

  if (!days.length) return null

  const archivedAt = new Date(
    timestampFor(raw.archivedAt, Date.now()),
  ).toISOString()

  return {
    id: text(raw.id, 100) || uid('rutina'),
    archivedAt,
    label: text(raw.label, 80) || routineLabelForDate(archivedAt),
    weeksCompleted: Math.max(
      0,
      Math.min(MAX_WEEKS, Math.round(number(raw.weeksCompleted, 0, 0, MAX_WEEKS))),
    ),
    days,
  }
}

function normalizeArchivedRoutine(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null

  try {
    const plan = normalizePlan(raw.plan)
    const cursorRaw =
      raw.cursor && typeof raw.cursor === 'object' ? raw.cursor : {}
    const archivedAt = timestampFor(raw.archivedAt, Date.now())

    return {
      plan,
      weights: normalizeWeights(raw.weights),
      cursor: {
        month: Math.max(1, Math.round(number(cursorRaw.month, 1, 1, 999))),
        week: Math.round(
          number(cursorRaw.week, 0, 0, plan.weeks.length - 1),
        ),
        day: Math.round(number(cursorRaw.day, 0, 0, MAX_DAYS - 1)),
      },
      routineStartedAt: normalizeStartedAt(
        raw.routineStartedAt,
        archivedAt,
      ),
      archivedAt,
    }
  } catch {
    return null
  }
}

export function normalizeState(input, { allowSession = true } = {}) {
  if (!input || typeof input !== 'object') fail('El archivo no contiene datos válidos.')

  const source = input.app === 'carga' && input.data ? input.data : input
  const plan = normalizePlan(source.plan)
  const now = Date.now()

  const cursorRaw = source.cursor && typeof source.cursor === 'object' ? source.cursor : {}
  const cursor = {
    month: Math.max(1, Math.round(number(cursorRaw.month, 1, 1, 999))),
    week: Math.round(number(cursorRaw.week, 0, 0, plan.weeks.length - 1)),
    day: Math.round(number(cursorRaw.day, 0, 0, MAX_DAYS - 1)),
  }

  const history = Array.isArray(source.history)
    ? source.history.map(normalizeHistoryEntry).filter(Boolean).slice(0, 200)
    : []

  const metaRaw = source.meta && typeof source.meta === 'object' ? source.meta : {}
  const createdAt = Number.isFinite(Number(metaRaw.createdAt))
    ? Number(metaRaw.createdAt)
    : now
  const cardioEnabled = Boolean(source.cardioEnabled)

  return {
    version: 1,
    plan,
    weights: normalizeWeights(source.weights),
    cursor,
    session: allowSession
      ? normalizeSession(source.session, plan, { cardioEnabled })
      : null,
    history,
    cardioEnabled,
    preferences: normalizePreferences(source.preferences),
    routineStartedAt: normalizeStartedAt(source.routineStartedAt, createdAt),
    weekClears: normalizeWeekClears(source.weekClears),
    cycleSessions: Math.max(
      0,
      Math.round(number(source.cycleSessions, 0, 0, 9999)),
    ),
    cycleCompletedPrompt: normalizeCyclePrompt(source.cycleCompletedPrompt),
    cycleFinishedPending: Boolean(source.cycleFinishedPending),
    archivedRoutine: normalizeArchivedRoutine(source.archivedRoutine),
    routineHistory: Array.isArray(source.routineHistory)
      ? source.routineHistory.map(normalizeRoutineHistoryEntry).filter(Boolean)
      : [],
    meta: {
      createdAt,
      lastExportedAt: Number.isFinite(Number(metaRaw.lastExportedAt))
        ? Number(metaRaw.lastExportedAt)
        : null,
    },
  }
}

export function summarizeState(state) {
  const weeks = state.plan.weeks.length
  const days = state.plan.weeks.reduce((sum, week) => sum + week.days.length, 0)
  const exercises = state.plan.weeks.reduce(
    (sum, week) =>
      sum + week.days.reduce((daySum, day) => daySum + day.exercises.length, 0),
    0,
  )

  return {
    weeks,
    days,
    exercises,
    history: state.history.length,
  }
}

export function parseBackupText(rawText) {
  let parsed
  try {
    parsed = JSON.parse(rawText)
  } catch {
    fail('El archivo no contiene un JSON válido.')
  }

  if (!parsed || parsed.app !== 'carga') {
    fail('Ese archivo no parece un respaldo de CARGA.')
  }

  const state = normalizeState(parsed, { allowSession: false })

  return {
    state,
    exportedAt: parsed.exportedAt || null,
    summary: summarizeState(state),
  }
}

export function buildBackup(state) {
  return {
    app: 'carga',
    version: 1,
    exportedAt: new Date().toISOString(),
    data: state,
  }
}
