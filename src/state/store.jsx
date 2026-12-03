import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from 'react'
import { clamp, roundTo, slugify, titleParts, uid } from '../lib/utils.js'
import { loadState, saveState } from '../lib/storage.js'
import { MAX_DAYS, normalizeState } from '../lib/schema.js'
import {
  fetchUserData,
  isSupabaseConfigured,
  signInWithGoogle,
  signOut,
  supabase,
  uploadUserData,
} from '../lib/supabase.js'

const StoreContext = createContext(null)
const GUEST_KEY = 'carga:guest:v1'

function readGuestMode() {
  try {
    return window.localStorage.getItem(GUEST_KEY) === '1'
  } catch {
    return false
  }
}

function writeGuestMode(value) {
  try {
    if (value) window.localStorage.setItem(GUEST_KEY, '1')
    else window.localStorage.removeItem(GUEST_KEY)
  } catch {
    // El modo invitado solo dura la sesión si el navegador no permite guardar.
  }
}

export function createEmptyPlan() {
  return {
    weeks: Array.from({ length: 4 }, (_, weekIndex) => ({
      id: `semana-${weekIndex + 1}`,
      label: `Semana ${weekIndex + 1}`,
      days: [],
    })),
  }
}

export const ROUTINE_RENEWAL_DAYS = 30

export function createInitialState() {
  return {
    version: 1,
    plan: createEmptyPlan(),
    weights: {},
    cursor: { month: 1, week: 0, day: 0 },
    session: null,
    history: [],
    routineStartedAt: new Date().toISOString(),
    weekClears: {},
    cycleCompletedPrompt: null,
    archivedRoutine: null,
    meta: {
      createdAt: Date.now(),
      lastExportedAt: null,
    },
  }
}

export function hasRoutine(state) {
  return Boolean(
    state?.plan?.weeks?.some((week) => week.days.length > 0) ||
      state?.history?.length,
  )
}

export function hasRoutineDays(state) {
  return Boolean(state?.plan?.weeks?.[0]?.days?.length)
}

// Diferencia en días corridos de calendario (no en sesiones completadas).
export function getRoutineCalendarDays(startedAt, now = Date.now()) {
  const start = new Date(startedAt)
  if (Number.isNaN(start.getTime())) return 0

  const today = new Date(now)
  const startDay = Date.UTC(
    start.getFullYear(),
    start.getMonth(),
    start.getDate(),
  )
  const todayDay = Date.UTC(
    today.getFullYear(),
    today.getMonth(),
    today.getDate(),
  )

  return Math.max(0, Math.floor((todayDay - startDay) / 86400000))
}

export function shouldRenewRoutine(state, now = Date.now()) {
  if (!hasRoutineDays(state) || !state?.routineStartedAt) return false
  return getRoutineCalendarDays(state.routineStartedAt, now) >= ROUTINE_RENEWAL_DAYS
}

// La rutina se considera iniciada antes si el usuario arranca en una semana
// avanzada, para que el aviso de 30 días coincida con su progreso real.
export function routineStartedAtForWeek(weekIndex, now = Date.now()) {
  const date = new Date(now)
  date.setDate(date.getDate() - Math.max(0, Math.round(Number(weekIndex) || 0)) * 7)
  return date.toISOString()
}

export function getWeek(state, weekIndex = state.cursor.week) {
  return state.plan.weeks[weekIndex] ?? state.plan.weeks[0]
}

export function getCursorDay(state) {
  return getWeek(state)?.days[state.cursor.day] ?? null
}

// Días realmente completados dentro de la semana del cursor. Se apoya en el
// historial para que el estado sobreviva a recargas y a limpiezas de semana.
export function getCompletedDays(state, weekIndex = state.cursor.week) {
  const completed = new Set()
  const clearedAt =
    Number(state.weekClears?.[`${state.cursor.month}-${weekIndex}`]) || 0

  state.history.forEach((entry) => {
    if (
      entry.month === state.cursor.month &&
      entry.week === weekIndex &&
      Number(entry.endedAt) > clearedAt
    ) {
      completed.add(entry.day)
    }
  })
  return completed
}

export function getDayById(state, weekId, dayId) {
  const week = state.plan.weeks.find((item) => item.id === weekId)
  return week?.days.find((day) => day.id === dayId) ?? null
}

export function getEffectiveWeight(state, exercise) {
  if (!exercise) return 0
  const stored = state.weights[exercise.key]
  return Number.isFinite(stored) ? stored : Number(exercise.baseWeight) || 0
}

export function cloneDay(day) {
  return {
    id: day.id,
    title: day.title,
    short: day.short,
    exercises: day.exercises.map((exercise) => ({ ...exercise })),
  }
}

export function nextPendingId(exercises, status, fromId, { includeFrom = false } = {}) {
  if (!exercises.length) return null
  const ids = exercises.map((exercise) => exercise.id)
  const fromIndex = ids.indexOf(fromId)
  const start = fromIndex < 0 ? -1 : fromIndex
  const firstOffset = includeFrom ? 0 : 1

  for (let offset = firstOffset; offset <= ids.length; offset += 1) {
    const id = ids[(start + offset + ids.length) % ids.length]
    if (status[id] !== 'done') return id
  }

  return null
}

export function sessionStats(session) {
  const exercises = session?.snapshot?.exercises ?? []
  const values = Object.values(session?.status ?? {})
  const done = values.filter((value) => value === 'done').length
  const skipped = values.filter((value) => value === 'skipped').length
  return {
    total: exercises.length,
    done,
    skipped,
    pending: exercises.length - done,
  }
}

export function advanceCursor(cursor, weeksCount = 4, daysCount = 3) {
  if (cursor.day < Math.max(0, daysCount - 1)) {
    return { ...cursor, day: cursor.day + 1 }
  }
  if (cursor.week < weeksCount - 1) {
    return { ...cursor, week: cursor.week + 1, day: 0 }
  }
  return { month: cursor.month + 1, week: 0, day: 0 }
}

// El avance se calcula con los días realmente completados de la semana: si
// todos están hechos, recién ahí cambia la semana; si falta alguno, el cursor
// vuelve a ese día pendiente. Repetir un día anterior nunca hace retroceder.
export function getNextCursor(state) {
  const { session } = state
  if (!session) return state.cursor

  const current = {
    month: state.cursor.month,
    week: state.cursor.week,
    day: state.cursor.day,
  }
  const trained = { month: session.month, week: session.week, day: session.day }

  if (trained.month !== current.month || trained.week !== current.week) {
    return current
  }

  const completed = getCompletedDays(state)
  completed.add(trained.day)
  const daysCount = Math.max(1, state.plan.weeks[current.week]?.days.length ?? 1)

  if (completed.size >= daysCount) {
    return advanceCursor(
      { ...current, day: daysCount - 1 },
      state.plan.weeks.length,
      daysCount,
    )
  }

  for (let offset = 1; offset <= daysCount; offset += 1) {
    const index = (trained.day + offset) % daysCount
    if (!completed.has(index)) return { ...current, day: index }
  }

  return current
}

// Detecta si esta sesión cierra la última semana del bloque actual.
export function getCycleCompletion(state) {
  const session = state.session
  if (!session) return null

  const totalWeeks = state.plan.weeks.length
  if (session.week < totalWeeks - 1) return null

  const daysCount = state.plan.weeks[session.week]?.days.length ?? 0
  if (!daysCount) return null

  const clearedAt =
    Number(state.weekClears?.[`${session.month}-${session.week}`]) || 0
  const completed = new Set()
  state.history.forEach((entry) => {
    if (
      entry.month === session.month &&
      entry.week === session.week &&
      Number(entry.endedAt) > clearedAt
    ) {
      completed.add(entry.day)
    }
  })

  // Repetir un día ya completado no vuelve a cerrar el ciclo.
  if (completed.has(session.day)) return null
  completed.add(session.day)
  if (completed.size < daysCount) return null

  const sessions =
    state.history.filter((entry) => entry.month === session.month).length + 1

  return {
    month: session.month,
    week: session.week,
    totalWeeks,
    daysCount,
    sessions,
  }
}

export function buildSessionSummary(state) {
  const session = state.session
  if (!session) return null

  const endedAt = Date.now()
  const stats = sessionStats(session)
  const cycle = getCycleCompletion(state)
  const nextCursor = cycle ? { ...state.cursor } : getNextCursor(state)
  const nextWeek = state.plan.weeks[nextCursor.week]
  const nextDay = nextWeek?.days[nextCursor.day]

  return {
    endedAt,
    startedAt: session.startedAt,
    duration: Math.max(0, endedAt - session.startedAt),
    dayTitle: session.snapshot.title,
    month: session.month,
    week: session.week,
    day: session.day,
    ...stats,
    nextCursor,
    nextTitle: cycle ? '' : nextDay?.title ?? '',
    nextDayNumber: nextCursor.day + 1,
    nextWeekNumber: nextCursor.week + 1,
    exerciseCount: session.snapshot.exercises.length,
    note: String(session.note ?? '').trim().slice(0, 240),
    cycleCompleted: Boolean(cycle),
  }
}

function replicateCanonicalDays(plan) {
  const canonical = plan.weeks[0]
  if (!canonical) return plan

  return {
    ...plan,
    weeks: plan.weeks.map((week) => ({
      ...week,
      days: canonical.days.map((day, dayIndex) => {
        const dayId = `${week.id}-dia-${dayIndex + 1}`
        return {
          ...day,
          id: dayId,
          exercises: day.exercises.map((exercise, exerciseIndex) => ({
            ...exercise,
            id: `${dayId}-ej-${exerciseIndex + 1}`,
          })),
        }
      }),
    })),
  }
}

export function buildPlanFromRoutine(days) {
  const canonicalDays = (Array.isArray(days) ? days : [])
    .slice(0, MAX_DAYS)
    .filter((day) => day && (day.title || day.name))
    .map((day, dayIndex) => {
      const title = String(day.title ?? day.name ?? `Día ${dayIndex + 1}`)
        .trim()
        .slice(0, 60) || `Día ${dayIndex + 1}`
      return {
        id: `semana-1-dia-${dayIndex + 1}`,
        title,
        short: String(day.short ?? titleParts(title)[0]).slice(0, 18),
        exercises: (Array.isArray(day.exercises) ? day.exercises : [])
          .filter((exercise) => exercise && String(exercise.name ?? '').trim())
          .map((exercise, exerciseIndex) => {
            const name = String(exercise.name).trim().slice(0, 80)
            return {
              id: `semana-1-dia-${dayIndex + 1}-ej-${exerciseIndex + 1}`,
              key: String(exercise.key ?? '').trim() || slugify(name),
              name,
              sets: Math.round(
                clamp(Number(exercise.sets ?? exercise.series) || 1, 1, 20),
              ),
              reps: String(exercise.reps ?? '10').trim().slice(0, 24) || '10',
              baseWeight: roundTo(
                clamp(Number(exercise.baseWeight ?? exercise.weight ?? exercise.peso) || 0, 0, 500),
                2,
              ),
              note: String(exercise.note ?? exercise.nota ?? '').trim().slice(0, 160),
              bloque: String(exercise.bloque ?? '').trim().slice(0, 40),
            }
          }),
      }
    })

  const base = {
    weeks: Array.from({ length: 4 }, (_, weekIndex) => ({
      id: `semana-${weekIndex + 1}`,
      label: `Semana ${weekIndex + 1}`,
      days: weekIndex === 0 ? canonicalDays : [],
    })),
  }

  return replicateCanonicalDays(base)
}

function snapshotRoutine(state) {
  return {
    plan: {
      weeks: state.plan.weeks.map((week) => ({
        ...week,
        days: week.days.map((day) => ({
          ...day,
          exercises: day.exercises.map((exercise) => ({ ...exercise })),
        })),
      })),
    },
    weights: { ...state.weights },
    cursor: { ...state.cursor },
    routineStartedAt: state.routineStartedAt,
    archivedAt: Date.now(),
  }
}

function updateDay(state, weekId, dayId, updater) {
  const weekIndex = state.plan.weeks.findIndex((week) => week.id === weekId)
  if (weekIndex < 0) return state

  let plan = {
    ...state.plan,
    weeks: state.plan.weeks.map((week, index) =>
      index !== weekIndex
        ? week
        : {
            ...week,
            days: week.days.map((day) => (day.id !== dayId ? day : updater(day))),
          },
    ),
  }

  // La rutina se edita una sola vez: los días canónicos se replican en las
  // cuatro semanas para que cualquier avance use siempre el mismo plan.
  if (weekIndex === 0) plan = replicateCanonicalDays(plan)

  return { ...state, plan }
}

function reducer(state, action) {
  switch (action.type) {
    case 'START_SESSION': {
      if (state.session) return state
      const week = getWeek(state)
      const dayIndex = Math.round(
        clamp(
          Number.isInteger(action.day) ? action.day : state.cursor.day,
          0,
          Math.max(0, (week?.days.length ?? 1) - 1),
        ),
      )
      const day = week?.days[dayIndex]
      if (!day || !day.exercises.length) return state

      return {
        ...state,
        session: {
          startedAt: Date.now(),
          month: state.cursor.month,
          week: state.cursor.week,
          day: dayIndex,
          activeId: day.exercises[0].id,
          returnId: null,
          status: {},
          snapshot: cloneDay(day),
        },
      }
    }

    case 'SELECT_EXERCISE': {
      if (!state.session) return state
      const exists = state.session.snapshot.exercises.some(
        (exercise) => exercise.id === action.id,
      )
      if (!exists) return state

      const { activeId, status } = state.session
      // Recordar el ejercicio pendiente que estaba en el panel para poder volver.
      const previousPending = activeId !== action.id && !status[activeId]
      const returnId = previousPending
        ? activeId
        : status[action.id] === 'done'
          ? state.session.returnId ?? null
          : null

      return {
        ...state,
        session: { ...state.session, activeId: action.id, returnId },
      }
    }

    case 'COMPLETE_EXERCISE': {
      if (!state.session) return state
      const { snapshot } = state.session
      const status = { ...state.session.status, [action.id]: 'done' }
      const nextId =
        nextPendingId(snapshot.exercises, status, action.id) ?? action.id

      return {
        ...state,
        session: { ...state.session, status, activeId: nextId, returnId: null },
      }
    }

    case 'UNMARK_EXERCISE': {
      if (!state.session) return state
      const status = { ...state.session.status }
      delete status[action.id]
      return {
        ...state,
        session: { ...state.session, status, activeId: action.id, returnId: null },
      }
    }

    case 'SKIP_EXERCISE': {
      if (!state.session) return state
      const { snapshot } = state.session
      const status = { ...state.session.status, [action.id]: 'skipped' }
      const nextId =
        nextPendingId(snapshot.exercises, status, action.id) ?? action.id

      return {
        ...state,
        session: { ...state.session, status, activeId: nextId, returnId: null },
      }
    }

    case 'RETURN_TO_ACTIVE': {
      if (!state.session) return state
      const { snapshot, status, returnId } = state.session
      const returnable =
        returnId && status[returnId] !== 'done' ? returnId : null
      const nextId =
        returnable ??
        nextPendingId(snapshot.exercises, status, state.session.activeId)
      if (!nextId) return state
      return {
        ...state,
        session: { ...state.session, activeId: nextId, returnId: null },
      }
    }

    case 'SET_WEIGHT': {
      if (!action.key) return state
      const parsed = Number(action.value)
      if (!Number.isFinite(parsed)) return state
      const value = roundTo(clamp(parsed, 0, 500), 2)
      if (state.weights[action.key] === value) return state
      return {
        ...state,
        weights: { ...state.weights, [action.key]: value },
      }
    }

    case 'UPDATE_DAY_TITLE': {
      if (state.session) return state
      const title = String(action.title ?? '').trim().slice(0, 60)
      if (!title) return state
      return updateDay(state, action.weekId, action.dayId, (day) => ({
        ...day,
        title,
        short: titleParts(title)[0].slice(0, 18),
      }))
    }

    case 'ADD_DAY': {
      if (state.session) return state
      const canonical = state.plan.weeks[0]
      if (!canonical || canonical.days.length >= MAX_DAYS) return state

      const dayIndex = canonical.days.length
      const dayId = `semana-1-dia-${dayIndex + 1}`
      const newDay = {
        id: dayId,
        title: `Día ${dayIndex + 1}`,
        short: `Día ${dayIndex + 1}`,
        exercises: [],
      }
      let plan = {
        ...state.plan,
        weeks: state.plan.weeks.map((week, index) =>
          index === 0 ? { ...week, days: [...week.days, newDay] } : week,
        ),
      }
      plan = replicateCanonicalDays(plan)
      return { ...state, plan }
    }

    case 'DELETE_DAY': {
      if (state.session) return state
      const weekIndex = state.plan.weeks.findIndex(
        (week) => week.id === action.weekId,
      )
      if (weekIndex < 0) return state

      let plan = {
        ...state.plan,
        weeks: state.plan.weeks.map((week, index) =>
          index !== weekIndex
            ? week
            : {
                ...week,
                days: week.days.filter((day) => day.id !== action.dayId),
              },
        ),
      }

      if (weekIndex === 0) plan = replicateCanonicalDays(plan)

      const daysCount = plan.weeks[state.cursor.week]?.days.length ?? 0
      return {
        ...state,
        plan,
        cursor: {
          ...state.cursor,
          day: Math.max(0, Math.min(state.cursor.day, daysCount - 1)),
        },
      }
    }

    case 'CLEAR_WEEK': {
      if (state.session) return state
      return {
        ...state,
        weekClears: {
          ...state.weekClears,
          [`${state.cursor.month}-${state.cursor.week}`]: Date.now(),
        },
        cursor: { ...state.cursor, day: 0 },
      }
    }

    case 'RENEW_ROUTINE': {
      const at = Number(action.at) || Date.now()
      return { ...state, routineStartedAt: new Date(at).toISOString() }
    }

    case 'ADD_EXERCISE': {
      if (state.session) return state
      const exercise = {
        id: uid('ejercicio'),
        key: slugify(action.exercise.name),
        name: String(action.exercise.name ?? '').trim().slice(0, 80),
        sets: Math.round(clamp(Number(action.exercise.sets) || 1, 1, 20)),
        reps: String(action.exercise.reps ?? '10').trim().slice(0, 24) || '10',
        baseWeight: roundTo(clamp(Number(action.exercise.weight) || 0, 0, 500), 2),
        note: String(action.exercise.note ?? '').trim().slice(0, 160),
        bloque: String(action.exercise.bloque ?? '').trim().slice(0, 40),
      }
      if (!exercise.name) return state

      return {
        ...updateDay(state, action.weekId, action.dayId, (day) => ({
          ...day,
          exercises: [...day.exercises, exercise],
        })),
        weights: {
          ...state.weights,
          [exercise.key]: exercise.baseWeight,
        },
      }
    }

    case 'SET_EXERCISE_NOTE': {
      const dayIndex = Math.round(Number(action.dayIndex))
      const exerciseIndex = Math.round(Number(action.exerciseIndex))
      const note = String(action.note ?? '').trim().slice(0, 160)
      const canonicalDay = state.plan.weeks[0]?.days?.[dayIndex]
      if (!canonicalDay?.exercises?.[exerciseIndex]) return state

      let plan = {
        ...state.plan,
        weeks: state.plan.weeks.map((week, weekIndex) =>
          weekIndex !== 0
            ? week
            : {
                ...week,
                days: week.days.map((day, index) =>
                  index !== dayIndex
                    ? day
                    : {
                        ...day,
                        exercises: day.exercises.map((exercise, position) =>
                          position !== exerciseIndex
                            ? exercise
                            : { ...exercise, note },
                        ),
                      },
                ),
              },
        ),
      }
      plan = replicateCanonicalDays(plan)

      const session =
        state.session && state.session.day === dayIndex
          ? {
              ...state.session,
              snapshot: {
                ...state.session.snapshot,
                exercises: state.session.snapshot.exercises.map((exercise, index) =>
                  index !== exerciseIndex ? exercise : { ...exercise, note },
                ),
              },
            }
          : state.session

      return { ...state, plan, session }
    }

    case 'UPDATE_EXERCISE': {
      if (state.session) return state
      return updateDay(state, action.weekId, action.dayId, (day) => ({
        ...day,
        exercises: day.exercises.map((exercise) =>
          exercise.id !== action.exerciseId
            ? exercise
            : {
                ...exercise,
                name: String(action.patch.name ?? exercise.name).trim().slice(0, 80),
                sets: Math.round(
                  clamp(Number(action.patch.sets ?? exercise.sets) || 1, 1, 20),
                ),
                reps:
                  String(action.patch.reps ?? exercise.reps).trim().slice(0, 24) ||
                  exercise.reps,
                note: String(action.patch.note ?? exercise.note).trim().slice(0, 160),
                bloque: String(action.patch.bloque ?? exercise.bloque ?? '')
                  .trim()
                  .slice(0, 40),
              },
        ),
      }))
    }

    case 'DELETE_EXERCISE': {
      if (state.session) return state
      return updateDay(state, action.weekId, action.dayId, (day) => ({
        ...day,
        exercises: day.exercises.filter(
          (exercise) => exercise.id !== action.exerciseId,
        ),
      }))
    }

    case 'MOVE_EXERCISE': {
      if (state.session) return state
      return updateDay(state, action.weekId, action.dayId, (day) => {
        const index = day.exercises.findIndex(
          (exercise) => exercise.id === action.exerciseId,
        )
        const target = index + action.direction
        if (index < 0 || target < 0 || target >= day.exercises.length) return day
        const exercises = [...day.exercises]
        const [moved] = exercises.splice(index, 1)
        exercises.splice(target, 0, moved)
        return { ...day, exercises }
      })
    }

    case 'SET_CURSOR': {
      if (state.session) return state
      const week = Math.round(clamp(Number(action.week), 0, state.plan.weeks.length - 1))
      const daysCount = Math.max(1, state.plan.weeks[week]?.days.length ?? 1)
      const day = Math.round(clamp(Number(action.day), 0, daysCount - 1))
      return { ...state, cursor: { ...state.cursor, week, day } }
    }

    case 'SET_PROGRESS_POSITION': {
      if (state.session) return state
      const week = Math.round(
        clamp(Number(action.week), 0, state.plan.weeks.length - 1),
      )
      const daysCount = Math.max(1, state.plan.weeks[week]?.days.length ?? 1)
      const day = Math.round(clamp(Number(action.day), 0, daysCount - 1))
      const weekChanged = week !== state.cursor.week
      const at = Number(action.at) || Date.now()

      return {
        ...state,
        cursor: { ...state.cursor, week, day },
        routineStartedAt: weekChanged
          ? routineStartedAtForWeek(week, at)
          : state.routineStartedAt,
      }
    }

    case 'SET_SESSION_NOTE': {
      if (!state.session) return state
      return {
        ...state,
        session: {
          ...state.session,
          note: String(action.note ?? '').slice(0, 240),
        },
      }
    }

    case 'FINISH_SESSION': {
      if (!state.session) return state
      const { session } = state
      const endedAt = Number(action.endedAt) || Date.now()
      const stats = sessionStats(session)
      const cycle = getCycleCompletion(state)
      const nextCursor = cycle ? { ...state.cursor } : getNextCursor(state)

      const historyEntry = {
        id: uid('sesion'),
        month: session.month,
        week: session.week,
        day: session.day,
        dayTitle: session.snapshot.title,
        startedAt: session.startedAt,
        endedAt,
        duration: Math.max(0, endedAt - session.startedAt),
        total: stats.total,
        done: stats.done,
        skipped: stats.skipped,
        note: String(session.note ?? '').trim().slice(0, 240),
        exercises: session.snapshot.exercises.map((exercise) => ({
          key: exercise.key || slugify(exercise.name),
          name: exercise.name,
          sets: exercise.sets,
          reps: exercise.reps,
          weight: getEffectiveWeight(state, exercise),
          status: session.status[exercise.id] ?? 'pending',
        })),
      }

      return {
        ...state,
        session: null,
        cursor: nextCursor,
        history: [historyEntry, ...state.history].slice(0, 150),
        cycleCompletedPrompt: cycle
          ? {
              ...cycle,
              completedAt: endedAt,
              dismissed: false,
            }
          : state.cycleCompletedPrompt,
      }
    }

    case 'CONTINUE_CYCLE': {
      return {
        ...state,
        cursor: {
          month: state.cursor.month + 1,
          week: 0,
          day: 0,
        },
        session: null,
        cycleCompletedPrompt: null,
      }
    }

    case 'START_NEW_CYCLE': {
      return {
        ...state,
        plan: createEmptyPlan(),
        weights: {},
        cursor: { month: 1, week: 0, day: 0 },
        session: null,
        weekClears: {},
        cycleCompletedPrompt: null,
        archivedRoutine: snapshotRoutine(state),
      }
    }

    case 'RESTORE_ARCHIVED_ROUTINE': {
      if (!state.archivedRoutine) return state
      const archived = state.archivedRoutine
      return {
        ...state,
        plan: archived.plan,
        weights: archived.weights,
        cursor: archived.cursor,
        routineStartedAt: archived.routineStartedAt,
        session: null,
        weekClears: {},
        cycleCompletedPrompt: null,
        archivedRoutine: null,
      }
    }

    case 'DEFER_CYCLE_PROMPT': {
      if (!state.cycleCompletedPrompt) return state
      return {
        ...state,
        cycleCompletedPrompt: {
          ...state.cycleCompletedPrompt,
          dismissed: true,
        },
      }
    }

    case 'OPEN_CYCLE_PROMPT': {
      if (!state.cycleCompletedPrompt) return state
      return {
        ...state,
        cycleCompletedPrompt: {
          ...state.cycleCompletedPrompt,
          dismissed: false,
        },
      }
    }

    case 'DISCARD_SESSION':
      return { ...state, session: null }

    case 'REPLACE_ROUTINE': {
      const plan = buildPlanFromRoutine(action.days)
      const weights = {}
      plan.weeks[0]?.days.forEach((day) => {
        day.exercises.forEach((exercise) => {
          weights[exercise.key] = exercise.baseWeight
        })
      })

      const week = Math.round(
        clamp(Number(action.weekIndex) || 0, 0, plan.weeks.length - 1),
      )
      const daysCount = Math.max(1, plan.weeks[week]?.days.length ?? 1)
      const day = Math.round(
        clamp(Number(action.dayIndex) || 0, 0, daysCount - 1),
      )

      return {
        ...state,
        plan,
        weights,
        cursor: { month: 1, week, day },
        session: null,
        routineStartedAt: routineStartedAtForWeek(week),
        weekClears: {},
        cycleCompletedPrompt: null,
        archivedRoutine: null,
      }
    }

    case 'REPLACE_STATE':
      return action.state

    case 'MARK_EXPORTED':
      return {
        ...state,
        meta: { ...state.meta, lastExportedAt: Number(action.at) || Date.now() },
      }

    default:
      return state
  }
}

export function StoreProvider({ children }) {
  const [initial] = useState(() => loadState(createInitialState))
  const [state, dispatch] = useReducer(reducer, initial.state)
  const [storageError, setStorageError] = useState(initial.error)
  const [startupNotice, setStartupNotice] = useState(
    initial.recovered
      ? 'No pudimos leer los datos guardados. Arrancamos con un plan vacío y dejamos una copia del archivo dañado.'
      : null,
  )
  const [session, setSession] = useState(null)
  const [authLoading, setAuthLoading] = useState(isSupabaseConfigured)
  const [authError, setAuthError] = useState(null)
  const [guest, setGuest] = useState(readGuestMode)
  const [syncStatus, setSyncStatus] = useState('local')
  const [lastSyncedAt, setLastSyncedAt] = useState(null)

  const stateRef = useRef(state)
  stateRef.current = state
  const sessionRef = useRef(session)
  sessionRef.current = session
  const reconciledRef = useRef(null)
  const skipSyncRef = useRef(false)
  const syncTimerRef = useRef(null)
  const mountedRef = useRef(true)

  useEffect(() => {
    mountedRef.current = true
    if (!supabase) {
      setAuthLoading(false)
      return undefined
    }

    let active = true
    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!active) return
        setSession(data.session ?? null)
        setAuthLoading(false)
      })
      .catch(() => {
        if (!active) return
        setAuthLoading(false)
      })

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!active) return
      setSession(nextSession ?? null)
      setAuthLoading(false)
    })

    return () => {
      active = false
      mountedRef.current = false
      listener.subscription.unsubscribe()
    }
  }, [])

  useEffect(() => {
    const result = saveState(state)
    if (!result.ok) setStorageError(result.error)
  }, [state])

  // Al iniciar sesión: si ya había datos locales, se suben tal cual. Si no,
  // se intenta recuperar la nube. Usuario nuevo = plan vacío + onboarding.
  useEffect(() => {
    const user = session?.user
    if (!user || reconciledRef.current === user.id) return undefined

    reconciledRef.current = user.id
    let cancelled = false

    async function reconcile() {
      setAuthError(null)

      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        setSyncStatus('offline')
        return
      }

      setSyncStatus('syncing')
      try {
        const remote = await fetchUserData(user.id)
        if (cancelled) return

        if (hasRoutine(stateRef.current)) {
          await uploadUserData(user.id, stateRef.current)
          if (cancelled) return
          setSyncStatus('synced')
          setLastSyncedAt(Date.now())
          return
        }

        if (remote?.payload) {
          const restored = normalizeState(remote.payload, { allowSession: true })
          skipSyncRef.current = true
          dispatch({ type: 'REPLACE_STATE', state: restored })
          setSyncStatus('synced')
          setLastSyncedAt(Date.parse(remote.updated_at) || Date.now())
          return
        }

        setSyncStatus('local')
      } catch (error) {
        if (cancelled) return
        reconciledRef.current = null
        setSyncStatus('error')
        setAuthError(
          error instanceof Error
            ? error.message
            : 'No pudimos conectar con la nube.',
        )
      }
    }

    reconcile()
    return () => {
      cancelled = true
    }
  }, [session?.user?.id])

  // Cada cambio se guarda primero en localStorage y, con sesión e internet,
  // se sincroniza en segundo plano (con un pequeño debounce).
  useEffect(() => {
    if (skipSyncRef.current) {
      skipSyncRef.current = false
      return undefined
    }

    const user = sessionRef.current?.user
    if (!user) {
      setSyncStatus('local')
      return undefined
    }

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setSyncStatus('offline')
      return undefined
    }

    setSyncStatus('syncing')
    if (syncTimerRef.current) window.clearTimeout(syncTimerRef.current)
    syncTimerRef.current = window.setTimeout(async () => {
      try {
        await uploadUserData(user.id, stateRef.current)
        if (!mountedRef.current) return
        setSyncStatus('synced')
        setLastSyncedAt(Date.now())
      } catch (error) {
        if (!mountedRef.current) return
        setSyncStatus('error')
        setAuthError(
          error instanceof Error ? error.message : 'No pudimos sincronizar.',
        )
      }
    }, 1400)

    return () => {
      if (syncTimerRef.current) window.clearTimeout(syncTimerRef.current)
    }
  }, [state])

  useEffect(() => {
    function handleOnline() {
      if (!sessionRef.current?.user) return
      setSyncStatus('syncing')
    }
    function handleOffline() {
      setSyncStatus('offline')
    }

    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)
    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [])

  useEffect(() => {
    const flush = () => saveState(stateRef.current)
    window.addEventListener('pagehide', flush)
    return () => window.removeEventListener('pagehide', flush)
  }, [])

  const continueAsGuest = useCallback(() => {
    writeGuestMode(true)
    setGuest(true)
    setAuthError(null)
  }, [])

  const handleGoogleSignIn = useCallback(async () => {
    setAuthError(null)
    if (!isSupabaseConfigured) {
      const message =
        'Supabase no está configurado. Agregá VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY, o continuá sin cuenta.'
      setAuthError(message)
      return { ok: false, error: message }
    }

    try {
      writeGuestMode(false)
      setGuest(false)
      await signInWithGoogle()
      return { ok: true }
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'No pudimos abrir Google.'
      setAuthError(message)
      return { ok: false, error: message }
    }
  }, [])

  const handleSignOut = useCallback(async () => {
    try {
      await signOut()
    } catch (error) {
      setAuthError(
        error instanceof Error ? error.message : 'No pudimos cerrar la sesión.',
      )
    }
    reconciledRef.current = null
    writeGuestMode(false)
    setGuest(false)
    setSession(null)
    setSyncStatus('local')
  }, [])

  const syncNow = useCallback(async () => {
    const user = sessionRef.current?.user
    if (!user) {
      return { ok: false, error: 'Iniciá sesión para sincronizar.' }
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setSyncStatus('offline')
      return { ok: false, error: 'Sin conexión. Probá cuando vuelva internet.' }
    }

    setSyncStatus('syncing')
    try {
      if (!hasRoutine(stateRef.current)) {
        const remote = await fetchUserData(user.id)
        if (remote?.payload) {
          const restored = normalizeState(remote.payload, { allowSession: true })
          skipSyncRef.current = true
          dispatch({ type: 'REPLACE_STATE', state: restored })
          setSyncStatus('synced')
          setLastSyncedAt(Date.now())
          return { ok: true, restored: true }
        }
      }

      await uploadUserData(user.id, stateRef.current)
      setSyncStatus('synced')
      setLastSyncedAt(Date.now())
      setAuthError(null)
      return { ok: true }
    } catch (error) {
      setSyncStatus('error')
      const message =
        error instanceof Error ? error.message : 'No pudimos sincronizar.'
      setAuthError(message)
      return { ok: false, error: message }
    }
  }, [])

  const value = useMemo(
    () => ({
      state,
      dispatch,
      storageError,
      startupNotice,
      dismissStartupNotice: () => setStartupNotice(null),
      session,
      user: session?.user ?? null,
      authLoading,
      authError,
      guest,
      syncStatus,
      lastSyncedAt,
      isSupabaseConfigured,
      continueAsGuest,
      signInWithGoogle: handleGoogleSignIn,
      signOut: handleSignOut,
      syncNow,
      dismissAuthError: () => setAuthError(null),
    }),
    [
      state,
      storageError,
      startupNotice,
      session,
      authLoading,
      authError,
      guest,
      syncStatus,
      lastSyncedAt,
      continueAsGuest,
      handleGoogleSignIn,
      handleSignOut,
      syncNow,
    ],
  )

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}

export function useStore() {
  const context = useContext(StoreContext)
  if (!context) throw new Error('useStore debe usarse dentro de StoreProvider.')
  return context
}
