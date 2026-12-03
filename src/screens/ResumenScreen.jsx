import { useMemo, useState } from 'react'
import {
  CalendarDays,
  ChartColumn,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Dumbbell,
  History,
  Minus,
  TrendingDown,
  TrendingUp,
  Trophy,
} from 'lucide-react'
import RoutineHistoryModal from '../components/RoutineHistoryModal.jsx'
import {
  formatClock,
  formatNumber,
  formatShortDate,
  formatWeight,
} from '../lib/format.js'
import { slugify } from '../lib/utils.js'
import { useStore } from '../state/store.jsx'

const ALL_FILTER = { id: 'all', label: 'Todos' }

const STATUS_LABEL = {
  done: 'Hecho',
  skipped: 'Pospuesto',
  pending: 'Pendiente',
}

function exerciseKey(exercise) {
  return exercise?.key || slugify(exercise?.name ?? '')
}

function buildCatalog(state) {
  const catalog = new Map()
  const weeks = Array.isArray(state?.plan?.weeks) ? state.plan.weeks : []
  const days = Array.isArray(weeks[0]?.days) ? weeks[0].days : []

  days.forEach((day, dayIndex) => {
    const exercises = Array.isArray(day?.exercises) ? day.exercises : []
    exercises.forEach((exercise, position) => {
      const key = exerciseKey(exercise)
      const existing = catalog.get(key)
      if (existing) {
        existing.days.add(dayIndex)
        return
      }

      catalog.set(key, {
        key,
        name: exercise?.name || 'Ejercicio',
        planExercise: exercise,
        baseWeight: Number(exercise?.baseWeight) || 0,
        days: new Set([dayIndex]),
        order: dayIndex * 100 + position,
      })
    })
  })

  const history = Array.isArray(state?.history) ? state.history : []
  history.forEach((entry) => {
    const exercises = Array.isArray(entry?.exercises) ? entry.exercises : []
    exercises.forEach((exercise) => {
      const key = exerciseKey(exercise)
      const existing = catalog.get(key)

      if (existing) {
        existing.days.add(Number(entry?.day) || 0)
        return
      }

      catalog.set(key, {
        key,
        name: exercise?.name || 'Ejercicio',
        planExercise: null,
        baseWeight: 0,
        days: new Set([Number(entry?.day) || 0]),
        order: 10000 + catalog.size,
      })
    })
  })

  return [...catalog.values()]
}

function buildRecords(history) {
  const records = new Map()
  const entries = Array.isArray(history) ? history : []

  entries.forEach((entry, index) => {
    const date = Number(entry?.endedAt) || Number(entry?.startedAt) || 0
    const exercises = Array.isArray(entry?.exercises) ? entry.exercises : []

    exercises.forEach((exercise) => {
      if (exercise?.status !== 'done') return
      const key = exerciseKey(exercise)
      if (!records.has(key)) records.set(key, [])
      records.get(key).push({
        key,
        name: exercise?.name || 'Ejercicio',
        weight: Number(exercise?.weight) || 0,
        date,
        day: Number(entry?.day) || 0,
        index,
      })
    })
  })

  records.forEach((list) => {
    list.sort((a, b) => a.date - b.date || a.index - b.index)
  })

  return records
}

function currentWeightFor(state, item, records) {
  const weights = state?.weights && typeof state.weights === 'object' ? state.weights : {}
  const stored = weights[item?.key]
  if (Number.isFinite(stored)) return stored
  if (item?.planExercise && Number(item.planExercise.baseWeight) > 0) {
    return Number(item.planExercise.baseWeight)
  }
  if (Array.isArray(records) && records.length) {
    return records[records.length - 1].weight
  }
  return Number(item?.baseWeight) || 0
}

function deltaFor(value) {
  const rounded = Math.round(value * 100) / 100
  if (Math.abs(rounded) < 0.001) {
    return { tone: 'flat', label: 'Sin cambios' }
  }
  return rounded > 0
    ? { tone: 'up', label: `+${formatNumber(rounded)} kg` }
    : { tone: 'down', label: `-${formatNumber(Math.abs(rounded))} kg` }
}

function DeltaIcon({ tone }) {
  if (tone === 'up') return <TrendingUp size={13} aria-hidden="true" />
  if (tone === 'down') return <TrendingDown size={13} aria-hidden="true" />
  return <Minus size={13} aria-hidden="true" />
}

export default function ResumenScreen() {
  const { state } = useStore()
  const [filter, setFilter] = useState('all')
  const [openExercises, setOpenExercises] = useState(() => new Set())
  const [openHistory, setOpenHistory] = useState(() => new Set())
  const [pcOpen, setPcOpen] = useState(false)
  const [routineHistoryOpen, setRoutineHistoryOpen] = useState(false)
  const archivedRoutines = Array.isArray(state.routineHistory)
    ? state.routineHistory.length
    : 0
  const cursor =
    state.cursor && typeof state.cursor === 'object'
      ? state.cursor
      : { month: 1, week: 0, day: 0 }
  const planWeeks = Array.isArray(state.plan?.weeks) ? state.plan.weeks : []
  const planDays = Array.isArray(planWeeks[0]?.days) ? planWeeks[0].days : []
  const rawHistory = Array.isArray(state.history) ? state.history : []
  const weekClears =
    state.weekClears && typeof state.weekClears === 'object' ? state.weekClears : {}

  const history = useMemo(
    () =>
      [...rawHistory].sort(
        (a, b) => (Number(b?.endedAt) || 0) - (Number(a?.endedAt) || 0),
      ),
    [rawHistory],
  )

  const items = useMemo(() => {
    const catalog = buildCatalog(state)
    const recordsMap = buildRecords(rawHistory)

    return catalog
      .map((item) => {
        const records = recordsMap.get(item.key) ?? []
        const current = currentWeightFor(state, item, records)
        const initial = item.planExercise
          ? Number(item.planExercise.baseWeight) || 0
          : records.length
            ? records[0].weight
            : Number(item.baseWeight) || 0
        const previous = records.length
          ? records[records.length - 1].weight
          : initial
        const maxHistorical = records.reduce(
          (max, record) => Math.max(max, record.weight),
          0,
        )
        const isPC = current === 0
        const isPR =
          !isPC &&
          current >= maxHistorical &&
          (records.length > 1 || current > initial)

        return {
          ...item,
          records,
          current,
          initial,
          previous,
          isPC,
          isPR,
          delta: deltaFor(current - previous),
          order: item.order,
        }
      })
      .sort((a, b) => a.order - b.order)
  }, [state, rawHistory])

  const loadUps = useMemo(
    () =>
      items.filter(
        (item) => !item.isPC && item.current > item.initial + 0.001,
      ).length,
    [items],
  )

  const visibleItems = useMemo(() => {
    const filtered =
      filter === 'all'
        ? items
        : items.filter((item) => item.days.has(Number(filter)))
    return filtered
  }, [items, filter])

  const weightedItems = visibleItems.filter((item) => !item.isPC)
  const pcItems = visibleItems.filter((item) => item.isPC)
  const pcSessions = pcItems.reduce(
    (sum, item) => sum + item.records.length,
    0,
  )

  const dayFilters = planDays.map((day, index) => ({
    id: String(index),
    label: `Día ${index + 1}`,
  }))

  const attendance = useMemo(
    () =>
      Array.from({ length: 4 }, (_, weekIndex) => {
        const clearedAt =
          Number(weekClears[`${cursor.month}-${weekIndex}`]) || 0
        const dayCount = planDays.length
        const days = Array.from({ length: dayCount }, (_, day) =>
          history.some(
            (entry) =>
              entry?.month === cursor.month &&
              entry?.week === weekIndex &&
              entry?.day === day &&
              Number(entry?.endedAt) > clearedAt,
          ),
        )
        return {
          weekIndex,
          days,
          count: days.filter(Boolean).length,
        }
      }),
    [history, cursor.month, planDays, weekClears],
  )

  function toggleSet(setter, id) {
    setter((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  return (
    <div className="resumen">
      <header className="resumen__head">
        <div>
          <span className="resumen__kicker">Constancia y progreso</span>
          <h1>Resumen</h1>
        </div>
        <span className="resumen__cycle">
          Mes {cursor.month} · Semana {cursor.week + 1}/4
        </span>
      </header>

      <section className="resumen-stats" aria-label="Resumen de constancia">
        <div className="resumen-stat">
          <span className="resumen-stat__label">Entrenamientos</span>
          <strong>
            {history.length}
            <span> completados</span>
          </strong>
        </div>
        <div className="resumen-stat">
          <span className="resumen-stat__label">Ciclo actual</span>
          <strong className="resumen-stat__cycle">
            Mes {cursor.month}
            <span> · Semana {cursor.week + 1}/4</span>
          </strong>
        </div>
        <div className="resumen-stat">
          <span className="resumen-stat__label">Subidas de carga</span>
          <strong>
            {loadUps}
            <span> {loadUps === 1 ? 'ejercicio' : 'ejercicios'}</span>
          </strong>
        </div>
      </section>

      <button
        type="button"
        className="routine-history-card"
        onClick={() => setRoutineHistoryOpen(true)}
      >
        <span className="routine-history-card__icon" aria-hidden="true">
          <History size={20} />
        </span>
        <span className="routine-history-card__text">
          <strong>Historial de rutinas</strong>
          <span>
            {archivedRoutines === 0
              ? 'Todavía no hay rutinas archivadas'
              : `${archivedRoutines} ${
                  archivedRoutines === 1 ? 'rutina archivada' : 'rutinas archivadas'
                }`}
          </span>
        </span>
        <ChevronRight size={20} aria-hidden="true" />
      </button>

      <section className="resumen-section" aria-labelledby="attendance-title">
        <div className="resumen-section__head">
          <h2 id="attendance-title">Asistencia</h2>
          <span>Últimas 4 semanas</span>
        </div>

        <div className="attendance">
          {attendance.map((week) => {
            const current = week.weekIndex === cursor.week
            return (
              <div
                key={week.weekIndex}
                className={`attendance__week${current ? ' is-current' : ''}`}
              >
                <div className="attendance__label">
                  <strong>Sem {week.weekIndex + 1}</strong>
                  <span>{week.count}/{week.days.length}</span>
                </div>
                <div className="attendance__days">
                  {week.days.map((done, dayIndex) => (
                    <span
                      key={dayIndex}
                      className={`attendance__day${done ? ' is-done' : ''}`}
                      aria-label={`Semana ${week.weekIndex + 1}, Día ${
                        dayIndex + 1
                      }: ${done ? 'completado' : 'pendiente'}`}
                    >
                      {done ? (
                        <Check size={13} strokeWidth={3} aria-hidden="true" />
                      ) : (
                        `D${dayIndex + 1}`
                      )}
                    </span>
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      </section>

      {history.length === 0 ? (
        <section className="resumen-empty" aria-labelledby="resumen-empty-title">
          <span className="resumen-empty__icon" aria-hidden="true">
            <ChartColumn size={22} />
          </span>
          <h2 id="resumen-empty-title">Todavía no hay datos</h2>
          <p>
            Cuando completes tu primera sesión, acá vas a ver la evolución de tus
            pesos, tus récords personales y el historial de entrenamientos.
          </p>
        </section>
      ) : (
        <>
          <section
            className="resumen-section"
            aria-labelledby="progression-title"
          >
            <div className="resumen-section__head">
              <h2 id="progression-title">Progresión de pesos</h2>
              <span>{weightedItems.length} ejercicios</span>
            </div>

            <div className="progress-filters" role="group" aria-label="Filtrar por día">
              {[ALL_FILTER, ...dayFilters].map((option) => (
                <button
                  key={option.id}
                  type="button"
                  className={`progress-filter${
                    filter === option.id ? ' is-active' : ''
                  }`}
                  onClick={() => setFilter(option.id)}
                  aria-pressed={filter === option.id}
                >
                  {option.label}
                </button>
              ))}
            </div>

            {weightedItems.length ? (
              <div className="progress-list">
                {weightedItems.map((item) => {
                  const open = openExercises.has(item.key)
                  const dayLabel = [...item.days]
                    .sort((a, b) => a - b)
                    .map((day) => `Día ${day + 1}`)
                    .join(' · ')

                  return (
                    <article
                      key={item.key}
                      className={`progress-card${item.isPR ? ' is-pr' : ''}`}
                    >
                      <button
                        type="button"
                        className="progress-card__toggle"
                        onClick={() => toggleSet(setOpenExercises, item.key)}
                        aria-expanded={open}
                      >
                        <div className="progress-card__text">
                          <span className="progress-card__name">{item.name}</span>
                          <span className="progress-card__meta">
                            <span>{dayLabel}</span>
                            {item.isPR && (
                              <span className="pr-badge">
                                <Trophy size={11} aria-hidden="true" />
                                PR
                              </span>
                            )}
                          </span>
                        </div>

                        <div className="progress-card__weight">
                          <span className="progress-card__current">
                            {formatNumber(item.current)}
                            <small>kg</small>
                          </span>
                          <span className={`progress-card__delta delta--${item.delta.tone}`}>
                            <DeltaIcon tone={item.delta.tone} />
                            {item.delta.label}
                          </span>
                          <span className="progress-card__ref">
                            Inicial {item.initial === 0 ? '0 kg' : formatWeight(item.initial)}
                          </span>
                        </div>
                      </button>

                      {open && (
                        <div className="progress-card__history">
                          {item.records.length ? (
                            <ul>
                              {[...item.records].reverse().map((record, index) => (
                                <li key={`${record.date}-${index}`}>
                                  <span>
                                    {formatShortDate(record.date)}
                                    <small> · Día {record.day + 1}</small>
                                  </span>
                                  <strong>{formatWeight(record.weight)}</strong>
                                </li>
                              ))}
                            </ul>
                          ) : (
                            <p className="progress-card__empty">
                              Sin sesiones registradas todavía. El peso actual es tu
                              punto de partida.
                            </p>
                          )}
                        </div>
                      )}
                    </article>
                  )
                })}
              </div>
            ) : (
              <p className="empty-copy">
                No hay ejercicios con carga para este filtro.
              </p>
            )}

            {pcItems.length > 0 && (
              <div className="pc-panel">
                <button
                  type="button"
                  className="pc-toggle"
                  onClick={() => setPcOpen((open) => !open)}
                  aria-expanded={pcOpen}
                >
                  <Dumbbell size={17} aria-hidden="true" />
                  <strong>Ejercicios sin carga</strong>
                  <span>
                    {pcItems.length} ejercicios · {pcSessions} sesiones
                  </span>
                  {pcOpen ? (
                    <ChevronUp size={18} aria-hidden="true" />
                  ) : (
                    <ChevronDown size={18} aria-hidden="true" />
                  )}
                </button>

                {pcOpen && (
                  <ul className="pc-list">
                    {pcItems.map((item) => (
                      <li key={item.key}>
                        <span>
                          {item.name}
                          <small>
                            {[...item.days]
                              .sort((a, b) => a - b)
                              .map((day) => `Día ${day + 1}`)
                              .join(' · ')}
                          </small>
                        </span>
                        <strong>
                          {item.records.length}{' '}
                          <small>
                            {item.records.length === 1 ? 'sesión' : 'sesiones'}
                          </small>
                        </strong>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </section>

          <section className="resumen-section" aria-labelledby="recent-title">
            <div className="resumen-section__head">
              <h2 id="recent-title">Historial reciente</h2>
              <span>{history.length} sesiones</span>
            </div>

            <ul className="recent-list">
              {history.map((entry, entryIndex) => {
                const entryId = entry?.id ?? `sesion-${entryIndex}`
                const open = openHistory.has(entryId)
                const entryExercises = Array.isArray(entry?.exercises)
                  ? entry.exercises
                  : []
                const cardioSeconds =
                  Number(entry?.cardio?.seconds) ||
                  (Number(entry?.cardio?.minutes) || 0) * 60
                return (
                  <li key={entryId} className="recent-item">
                    <button
                      type="button"
                      className="recent-toggle"
                      onClick={() => toggleSet(setOpenHistory, entryId)}
                      aria-expanded={open}
                    >
                      <span className="recent-toggle__text">
                        <span className="recent-toggle__date">
                          <CalendarDays size={13} aria-hidden="true" />
                          {formatShortDate(entry?.endedAt)}
                        </span>
                        <strong>
                          Día {(Number(entry?.day) || 0) + 1} ·{' '}
                          {entry?.dayTitle || 'Entrenamiento'}
                        </strong>
                      </span>
                      <span className="recent-toggle__meta">
                        <span>
                          <strong>{Number(entry?.done) || 0}</strong>/
                          {Number(entry?.total) || 0}
                        </span>
                        {open ? (
                          <ChevronUp size={18} aria-hidden="true" />
                        ) : (
                          <ChevronDown size={18} aria-hidden="true" />
                        )}
                      </span>
                    </button>

                    {open && (
                      <>
                        {entry?.note && (
                          <p className="recent-note">
                            <strong>Nota del día</strong>
                            {entry.note}
                          </p>
                        )}
                        {entry?.cardio?.enabled && entry?.cardio?.done && (
                          <p className="recent-note recent-note--cardio">
                            <strong>Cardio</strong>
                            {[
                              entry.cardio.type,
                              cardioSeconds > 0
                                ? formatClock(cardioSeconds * 1000)
                                : '',
                            ]
                              .filter(Boolean)
                              .join(' · ') || 'Completado'}
                          </p>
                        )}
                        <ul className="recent-detail">
                          {entryExercises.map((exercise, index) => (
                            <li key={`${exercise?.name}-${index}`}>
                              <span className="recent-detail__name">
                                {exercise?.name || 'Ejercicio'}
                                <small>
                                  {exercise?.sets} × {exercise?.reps}
                                  {exercise?.status !== 'done' && (
                                    <> · {STATUS_LABEL[exercise?.status] ?? 'Pendiente'}</>
                                  )}
                                </small>
                              </span>
                              <span
                                className={`recent-detail__weight${
                                  exercise?.status !== 'done' ? ' is-muted' : ''
                                }`}
                              >
                                {formatWeight(exercise?.weight)}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </>
                    )}
                  </li>
                )
              })}
            </ul>
          </section>
        </>
      )}

      <RoutineHistoryModal
        open={routineHistoryOpen}
        onClose={() => setRoutineHistoryOpen(false)}
      />
    </div>
  )
}
