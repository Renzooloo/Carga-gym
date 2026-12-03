import { Fragment, useEffect, useState } from 'react'
import { CalendarDays, CornerUpLeft, Play, Timer } from 'lucide-react'
import PlateRing from '../components/PlateRing.jsx'
import SessionTimer from '../components/SessionTimer.jsx'
import Sheet from '../components/Sheet.jsx'
import { useToast } from '../components/Toast.jsx'
import {
  getCompletedDays,
  getEffectiveWeight,
  getWeek,
  useStore,
} from '../state/store.jsx'
import { formatDuration, formatRelative, weightParts } from '../lib/format.js'
import { titleParts, totalSets } from '../lib/utils.js'

export default function TodayScreen({ onStart }) {
  const { state } = useStore()
  const { toast } = useToast()
  const [selectorOpen, setSelectorOpen] = useState(false)
  const [viewDay, setViewDay] = useState(state.cursor.day)
  const [dayDialog, setDayDialog] = useState(null)

  const week = getWeek(state)
  const day = week?.days[viewDay] ?? week?.days[0] ?? null
  const completedDays = getCompletedDays(state)
  const completedCount = completedDays.size
  const parts = titleParts(day?.title ?? 'Entrenamiento')
  const lastSession = state.history[0]
  const hasExercises = Boolean(day?.exercises.length)
  const isTraining = Boolean(state.session)
  const viewingOther = viewDay !== state.cursor.day

  useEffect(() => {
    setViewDay(state.cursor.day)
  }, [
    state.cursor.month,
    state.cursor.week,
    state.cursor.day,
    state.history.length,
  ])

  function requestDay(index) {
    if (isTraining) return
    if (!week?.days[index]) return
    if (index === viewDay) return
    if (index === state.cursor.day) {
      setViewDay(index)
      return
    }

    const completed = completedDays.has(index)
    const mode = completed
      ? 'retrain'
      : index > state.cursor.day
        ? 'skip'
        : 'other'
    setDayDialog({ dayIndex: index, mode })
  }

  function confirmDay() {
    if (!dayDialog) return
    const index = dayDialog.dayIndex
    setViewDay(index)
    setDayDialog(null)
    setSelectorOpen(false)
    toast(`Viendo Día ${index + 1} · ${week.days[index]?.title ?? ''}`)
  }

  function returnToCurrent() {
    setViewDay(state.cursor.day)
    toast(`Volviste al Día ${state.cursor.day + 1}`)
  }

  const dialogCopy =
    dayDialog?.mode === 'retrain' ? (
      <p>
        Ya completaste el <strong>Día {dayDialog.dayIndex + 1}</strong> esta semana.
        ¿Querés volver a entrenarlo?
      </p>
    ) : dayDialog?.mode === 'skip' ? (
      <p>
        Todavía no completaste el{' '}
        <strong>Día {state.cursor.day + 1}</strong>. ¿Querés saltar al{' '}
        <strong>Día {dayDialog.dayIndex + 1}</strong>?
      </p>
    ) : (
      <p>
        El <strong>Día {state.cursor.day + 1}</strong> es el que toca hoy. ¿Querés
        ver el <strong>Día {(dayDialog?.dayIndex ?? 0) + 1}</strong> igualmente?
      </p>
    )

  return (
    <div className="today">
      <section className="hero" aria-labelledby="today-title">
        <div className="hero__grain" aria-hidden="true" />
        <div className="hero__top">
          <span className="hero__kicker">
            {viewingOther ? 'VIENDO OTRO DÍA' : 'RUTINA DE HOY'}
          </span>
          <PlateRing
            completedDays={[...completedDays]}
            total={3}
            className="hero__ring"
          />
        </div>

        {viewingOther && (
          <button type="button" className="viewing-pill" onClick={returnToCurrent}>
            <CornerUpLeft size={15} aria-hidden="true" />
            <span>Viendo Día {viewDay + 1}</span>
            <span className="viewing-pill__dot" aria-hidden="true">
              ·
            </span>
            <strong>Volver al Día {state.cursor.day + 1} (toca hoy)</strong>
          </button>
        )}

        <h1 className="hero__title" id="today-title">
          <span className="sr-only">{day?.title ?? 'Entrenamiento'}</span>
          <span className="hero__words" aria-hidden="true">
            {parts.map((part, index) => (
              <span className="hero__word" key={`${part}-${index}`}>
                {part}
              </span>
            ))}
          </span>
        </h1>

        <div className="scoreboard" aria-label="Posición en el plan">
          <div className="scoreboard__cell">
            <span className="scoreboard__label">Mes</span>
            <strong>{state.cursor.month}</strong>
          </div>
          <div className="scoreboard__cell">
            <span className="scoreboard__label">Semana</span>
            <strong>
              {state.cursor.week + 1}
              <small> / {state.plan.weeks.length}</small>
            </strong>
          </div>
          <div className="scoreboard__cell">
            <span className="scoreboard__label">Día</span>
            <strong>
              {state.cursor.day + 1}
              <small> / 3</small>
            </strong>
          </div>
        </div>

        <div className="day-pips" role="group" aria-label="Días de la semana">
          {week.days.map((weekDay, index) => {
            const status = completedDays.has(index)
              ? 'done'
              : index === state.cursor.day
                ? 'current'
                : 'pending'
            const label =
              status === 'done'
                ? '✓ Completado'
                : status === 'current'
                  ? 'En curso'
                  : 'Pendiente'

            return (
              <button
                key={weekDay.id}
                type="button"
                className={`day-pip day-pip--${status}`}
                onClick={() => requestDay(index)}
                aria-current={status === 'current' ? 'true' : undefined}
                aria-label={`Día ${index + 1}, ${weekDay.title}, ${label}`}
                disabled={isTraining}
              >
                <span className="day-pip__title">Día {index + 1}</span>
                <span className="day-pip__status">{label}</span>
              </button>
            )
          })}
        </div>

        <button
          type="button"
          className="hero__change"
          onClick={() => setSelectorOpen(true)}
        >
          <CalendarDays size={17} aria-hidden="true" />
          Cambiar día
        </button>
      </section>

      <div className="today__meta">
        {lastSession ? (
          <p>
            Última sesión: <strong>{lastSession.dayTitle}</strong> ·{' '}
            {formatDuration(lastSession.duration)} · {formatRelative(lastSession.endedAt)}
          </p>
        ) : (
          <p>Primera sesión de este plan. Los pesos arrancan donde los dejaste.</p>
        )}
      </div>

      <section className="preview" aria-labelledby="preview-title">
        <div className="section-head">
          <h2 id="preview-title">Ejercicios de hoy</h2>
          <span>
            {day?.exercises.length ?? 0} ejercicios · {totalSets(day)} series
          </span>
        </div>

        {hasExercises ? (
          <ul className="preview__list">
            {day.exercises.map((exercise, index) => {
              const weight = getEffectiveWeight(state, exercise)
              const weightValue = weightParts(weight)
              const bloque = exercise.bloque?.trim() ?? ''
              const previousBloque =
                day.exercises[index - 1]?.bloque?.trim() ?? ''
              const showBlock = Boolean(bloque) && bloque !== previousBloque

              return (
                <Fragment key={exercise.id}>
                  {showBlock && (
                    <li className="block-divider">
                      <span>{bloque}</span>
                    </li>
                  )}
                  <li className="preview__row">
                    <div className="preview__text">
                      <span className="preview__name">{exercise.name}</span>
                      <span className="preview__meta">
                        {exercise.sets} × {exercise.reps}
                      </span>
                    </div>
                    <span className="preview__weight">
                      {weightValue.number}
                      {weightValue.unit && <small>{weightValue.unit}</small>}
                    </span>
                  </li>
                </Fragment>
              )
            })}
          </ul>
        ) : (
          <p className="empty-copy">
            Este día no tiene ejercicios. Agregalos desde Plan para poder empezar.
          </p>
        )}
      </section>

      <div className="cta-dock">
        {isTraining && (
          <p className="cta-dock__session">
            <Timer size={15} aria-hidden="true" />
            Sesión en curso
            <SessionTimer startedAt={state.session.startedAt} />
          </p>
        )}
        <button
          type="button"
          className="btn btn--primary btn--block btn--cta"
          onClick={() => onStart(isTraining ? undefined : viewDay)}
          disabled={!hasExercises && !isTraining}
        >
          <Play size={21} fill="currentColor" aria-hidden="true" />
          {isTraining ? 'Continuar entrenamiento' : 'Comenzar entrenamiento'}
        </button>
      </div>

      <Sheet
        open={selectorOpen}
        onClose={() => setSelectorOpen(false)}
        title="Cambiar de día"
        subtitle={`Mes ${state.cursor.month} · Semana ${state.cursor.week + 1}`}
        tone="light"
        size="auto"
      >
        {isTraining && (
          <div className="notice notice--dark">
            <p>
              Tenés una sesión en curso. Para cambiar de día, primero terminala o
              descartala.
            </p>
            <button type="button" className="text-button" onClick={() => onStart()}>
              Volver al entrenamiento
            </button>
          </div>
        )}

        <div className="selector-days">
          {week.days.map((selectorDay, index) => {
            const current = index === state.cursor.day
            const done = completedDays.has(index)
            return (
              <button
                key={selectorDay.id}
                type="button"
                className={`selector-day${current ? ' is-current' : ''}${
                  done ? ' is-done' : ''
                }`}
                onClick={() => {
                  setSelectorOpen(false)
                  requestDay(index)
                }}
                disabled={isTraining}
              >
                <span className="selector-day__num">
                  Día {index + 1}
                  {current ? ' · Hoy toca' : done ? ' · Completado' : ''}
                </span>
                <span className="selector-day__title">{selectorDay.title}</span>
                <span className="selector-day__meta">
                  {selectorDay.exercises.length} ejercicios
                </span>
              </button>
            )
          })}
        </div>
      </Sheet>

      <Sheet
        open={Boolean(dayDialog)}
        onClose={() => setDayDialog(null)}
        title={
          dayDialog?.mode === 'retrain'
            ? 'Día ya completado'
            : dayDialog?.mode === 'skip'
              ? 'Saltar de día'
              : 'Ver otro día'
        }
        tone="light"
        size="auto"
      >
        <div className="dialog-copy">{dialogCopy}</div>
        <div className="dialog-actions">
          <button
            type="button"
            className="btn btn--ghost"
            onClick={() => setDayDialog(null)}
          >
            Cancelar
          </button>
          <button type="button" className="btn btn--primary" onClick={confirmDay}>
            {dayDialog?.mode === 'retrain'
              ? `Ir al Día ${(dayDialog?.dayIndex ?? 0) + 1}`
              : dayDialog?.mode === 'skip'
                ? `Saltar al Día ${(dayDialog?.dayIndex ?? 0) + 1}`
                : `Ver Día ${(dayDialog?.dayIndex ?? 0) + 1}`}
          </button>
        </div>
      </Sheet>
    </div>
  )
}
