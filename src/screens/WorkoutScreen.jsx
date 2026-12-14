import { Fragment, useCallback, useEffect, useRef, useState } from 'react'
import {
  Check,
  CheckCircle2,
  Circle,
  CornerUpLeft,
  Flag,
  Pencil,
  RotateCcw,
  SkipForward,
  Timer,
  X,
} from 'lucide-react'
import CardioBar, { CardioClock } from '../components/CardioBar.jsx'
import ExerciseNoteInline from '../components/ExerciseNoteInline.jsx'
import RestTimer from '../components/RestTimer.jsx'
import SessionTimer from '../components/SessionTimer.jsx'
import Sheet from '../components/Sheet.jsx'
import WeightSheet from '../components/WeightSheet.jsx'
import {
  getEffectiveWeight,
  getNextCursor,
  sessionStats,
  useStore,
} from '../state/store.jsx'
import { formatWeight, weightParts } from '../lib/format.js'
import { haptic } from '../lib/utils.js'

function statusLabel(status) {
  if (status === 'done') return 'Completado'
  if (status === 'skipped') return 'Pospuesto'
  return 'Pendiente'
}

function StatusIcon({ status }) {
  if (status === 'done') return <CheckCircle2 size={20} aria-hidden="true" />
  if (status === 'skipped') return <SkipForward size={20} aria-hidden="true" />
  return <Circle size={19} aria-hidden="true" />
}

export default function WorkoutScreen({ onClose, onFinish, onDiscard }) {
  const { state, dispatch } = useStore()
  const { session } = state
  const [weightOpen, setWeightOpen] = useState(false)
  const [exitOpen, setExitOpen] = useState(false)
  const [exitMode, setExitMode] = useState('exit')
  const [finishOpen, setFinishOpen] = useState(false)
  const [announcement, setAnnouncement] = useState('')
  const [savedFlash, setSavedFlash] = useState(false)
  const savedTimer = useRef(null)
  const activeRowRef = useRef(null)

  const exercises = session?.snapshot?.exercises ?? []
  const active =
    exercises.find((exercise) => exercise.id === session?.activeId) ?? exercises[0] ?? null
  const activeStatus = active ? session?.status?.[active.id] ?? 'pending' : 'pending'
  const stats = sessionStats(session)
  const activeWeight = getEffectiveWeight(state, active)
  const parts = weightParts(activeWeight)
  const restSeconds = state.preferences?.restSeconds ?? 90

  const nextCursor = session ? getNextCursor(state) : null
  const nextDay =
    nextCursor && state.plan.weeks[nextCursor.week]?.days[nextCursor.day]

  useEffect(() => {
    setWeightOpen(false)
  }, [active?.id])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      activeRowRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      })
    }, 90)
    return () => window.clearTimeout(timer)
  }, [active?.id])

  useEffect(() => {
    let sentinel = null
    let cancelled = false

    const request = async () => {
      if (!('wakeLock' in navigator) || document.visibilityState !== 'visible') return
      try {
        const lock = await navigator.wakeLock.request('screen')
        if (cancelled) {
          lock.release?.()
        } else {
          sentinel = lock
        }
      } catch {
        // La app sigue funcionando sin mantener la pantalla encendida.
      }
    }

    request()
    const onVisibility = () => {
      if (document.visibilityState === 'visible') request()
    }
    document.addEventListener('visibilitychange', onVisibility)

    return () => {
      cancelled = true
      document.removeEventListener('visibilitychange', onVisibility)
      sentinel?.release?.()
    }
  }, [])

  useEffect(
    () => () => {
      window.clearTimeout(savedTimer.current)
    },
    [],
  )

  const flashSaved = () => {
    setSavedFlash(true)
    window.clearTimeout(savedTimer.current)
    savedTimer.current = window.setTimeout(() => setSavedFlash(false), 1500)
  }

  const handleSaveWeight = useCallback(
    (value) => {
      if (!active) return
      dispatch({ type: 'SET_WEIGHT', key: active.key, value })
      flashSaved()
    },
    [active, dispatch],
  )

  if (!session || !active) return null

  const selectExercise = (exercise) => {
    dispatch({ type: 'SELECT_EXERCISE', id: exercise.id })
    setAnnouncement(`${exercise.name} en el panel.`)
  }

  const completeExercise = () => {
    dispatch({ type: 'COMPLETE_EXERCISE', id: active.id })
    const hasMore = stats.pending > 1
    if (hasMore) {
      dispatch({ type: 'START_REST', seconds: restSeconds })
    }
    haptic(12)
    setAnnouncement(
      hasMore
        ? `${active.name} completado. Descanso de ${restSeconds} segundos.`
        : `${active.name} completado.`,
    )
  }

  const skipExercise = () => {
    dispatch({ type: 'SKIP_EXERCISE', id: active.id })
    haptic(10)
    setAnnouncement(`${active.name} queda pendiente para después.`)
  }

  const unmarkExercise = () => {
    dispatch({ type: 'UNMARK_EXERCISE', id: active.id })
    haptic(8)
    setAnnouncement(`${active.name} vuelve a pendiente.`)
  }

  const returnToActive = () => {
    dispatch({ type: 'RETURN_TO_ACTIVE' })
    setAnnouncement('Volviste al próximo ejercicio pendiente.')
  }

  const requestFinish = () => {
    setFinishOpen(true)
  }

  const finishNow = () => {
    setFinishOpen(false)
    onFinish()
  }

  const openExit = () => {
    setExitMode('exit')
    setExitOpen(true)
  }

  return (
    <div className="workout">
      <p className="sr-only" aria-live="polite">
        {announcement}
      </p>

      <header className="workout__top">
        <button
          type="button"
          className="icon-button icon-button--dark"
          onClick={openExit}
          aria-label="Salir del entrenamiento"
        >
          <X size={24} aria-hidden="true" />
        </button>

        <div className="workout__clock">
          <Timer size={17} aria-hidden="true" />
          <SessionTimer
            startedAt={session.workoutStartedAt ?? session.startedAt}
          />
          {state.cardioEnabled && <CardioClock session={session} />}
        </div>

        <div className="workout__top-right">
          <span className="workout__count" aria-label={`${stats.done} de ${stats.total} completados`}>
            {stats.done}/{stats.total}
          </span>
          <button type="button" className="workout__finish-link" onClick={requestFinish}>
            Finalizar
          </button>
        </div>
      </header>

      <RestTimer
        restEndsAt={session.restEndsAt}
        onExtend={() => dispatch({ type: 'EXTEND_REST', seconds: 30 })}
        onSkip={() => dispatch({ type: 'CLEAR_REST' })}
      />

      <div className="workout__body">
        <section className="workout__list" aria-labelledby="workout-list-title">
          <div className="workout__list-head">
            <h2 id="workout-list-title">Ejercicios</h2>
            <span>
              {stats.pending === 0
                ? 'Todo completo'
                : `${stats.pending} sin completar`}
            </span>
          </div>

          <ul className="exercise-list">
            {exercises.map((exercise, index) => {
              const status = session.status[exercise.id] ?? 'pending'
              const isActive = exercise.id === active.id
              const weight = getEffectiveWeight(state, exercise)
              const bloque = exercise.bloque?.trim() ?? ''
              const previousBloque =
                exercises[index - 1]?.bloque?.trim() ?? ''
              const showBlock = Boolean(bloque) && bloque !== previousBloque

              return (
                <Fragment key={exercise.id}>
                  {showBlock && (
                    <li className="block-divider block-divider--dark">
                      <span>{bloque}</span>
                    </li>
                  )}
                  <li>
                  <button
                    type="button"
                    ref={isActive ? activeRowRef : null}
                    className={`ex-row ex-row--${status}${isActive ? ' is-active' : ''}`}
                    onClick={() => selectExercise(exercise)}
                    aria-pressed={isActive}
                    aria-label={`${exercise.name}, ${statusLabel(status)}, ${formatWeight(weight)}`}
                  >
                    <span className="ex-row__status">
                      <StatusIcon status={status} />
                    </span>
                    <span className="ex-row__text">
                      <span className="ex-row__name">{exercise.name}</span>
                      <span className="ex-row__meta">
                        {exercise.sets} × {exercise.reps}
                        {status === 'skipped' && (
                          <span className="ex-row__flag">Pospuesto</span>
                        )}
                      </span>
                    </span>
                    <span className="ex-row__weight">{formatWeight(weight)}</span>
                  </button>
                  </li>
                </Fragment>
              )
            })}
          </ul>

          <p className="workout__hint">
            Tocá cualquier ejercicio para ponerlo en el panel. No importa el orden.
          </p>

          {state.cardioEnabled && (
            <CardioBar
              session={session}
              dispatch={dispatch}
              history={state.history}
              tone="dark"
            />
          )}
        </section>

        <section
          className={`work-panel work-panel--${activeStatus}`}
          aria-label="Ejercicio en el panel"
        >
          <div className="work-panel__head">
            <span className="work-panel__now">
              <span className="work-panel__dot" aria-hidden="true" />
              {activeStatus === 'done'
                ? 'Completado'
                : activeStatus === 'skipped'
                  ? 'Pospuesto'
                  : 'Ahora'}
            </span>
            {activeStatus === 'done' && <Check size={18} aria-hidden="true" />}
          </div>

          <h2 className="work-panel__title">{active.name}</h2>
          {active.note && (
            <ExerciseNoteInline
              note={active.note}
              tone="dark"
              className="work-panel__note-inline"
            />
          )}

          <div className="work-panel__stats" aria-label="Series y repeticiones">
            <div>
              <strong>{active.sets}</strong>
              <span>series</span>
            </div>
            <div>
              <strong>{active.reps}</strong>
              <span>reps</span>
            </div>
          </div>

          <button
            type="button"
            className="weight-readout"
            onClick={() => setWeightOpen(true)}
            aria-haspopup="dialog"
            aria-label={`Peso actual de ${active.name}: ${formatWeight(activeWeight)}. Tocar para ajustar.`}
          >
            <span className="weight-readout__label">Peso actual</span>
            <span className="weight-readout__number">
              {parts.number}
              {parts.unit && <small>{parts.unit}</small>}
            </span>
            <span className="weight-readout__hint">
              {savedFlash ? (
                <>
                  <Check size={14} aria-hidden="true" /> Guardado
                </>
              ) : (
                'Tocá para ajustar'
              )}
            </span>
            <Pencil
              className="weight-readout__icon"
              size={16}
              aria-hidden="true"
            />
          </button>

          <div className="work-panel__actions">
            {activeStatus === 'done' ? (
              <>
                <button
                  type="button"
                  className="btn work-panel__secondary"
                  onClick={unmarkExercise}
                >
                  <RotateCcw size={19} aria-hidden="true" />
                  Desmarcar
                </button>
                {stats.pending > 0 ? (
                  <button
                    type="button"
                    className="btn btn--yellow work-panel__primary"
                    onClick={returnToActive}
                  >
                    <CornerUpLeft size={19} aria-hidden="true" />
                    Volver al actual
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn btn--yellow work-panel__primary"
                    onClick={requestFinish}
                  >
                    <Flag size={19} aria-hidden="true" />
                    Finalizar rutina
                  </button>
                )}
              </>
            ) : (
              <>
                <button
                  type="button"
                  className="btn work-panel__secondary"
                  onClick={skipExercise}
                >
                  <SkipForward size={19} aria-hidden="true" />
                  Saltar
                </button>
                <button
                  type="button"
                  className="btn btn--yellow work-panel__primary"
                  onClick={completeExercise}
                >
                  <Check size={20} aria-hidden="true" />
                  Completar
                </button>
              </>
            )}
          </div>
        </section>
      </div>

      {weightOpen && (
        <WeightSheet
          exercise={active}
          value={activeWeight}
          onSave={handleSaveWeight}
          onClose={() => setWeightOpen(false)}
        />
      )}

      <Sheet
        open={finishOpen}
        onClose={() => setFinishOpen(false)}
        title={
          stats.pending > 0 ? '¿Finalizar con pendientes?' : 'Finalizar entrenamiento'
        }
        tone="light"
        size="auto"
      >
        <div className="dialog-copy">
          {stats.pending > 0 ? (
            <p>
              Quedan <strong>{stats.pending}</strong>{' '}
              {stats.pending === 1
                ? 'ejercicio sin completar'
                : 'ejercicios sin completar'}.
              La sesión se guarda y la rutina avanza.
            </p>
          ) : (
            <p>Todo listo. Guardá la sesión y la rutina avanza.</p>
          )}
          {nextDay && (
            <p className="dialog-copy__next">
              Sigue: Día {nextCursor.day + 1} · {nextDay.title}
            </p>
          )}
        </div>

        <label className="field finish-note">
          <span className="field__label">
            Nota del día / sensaciones (opcional)
          </span>
          <textarea
            value={session.note ?? ''}
            onChange={(event) =>
              dispatch({ type: 'SET_SESSION_NOTE', note: event.target.value })
            }
            maxLength={240}
            rows={3}
            placeholder="Ej. Buena energía, el hombro molestó un poco en press."
          />
        </label>

        <div className="dialog-actions">
          <button
            type="button"
            className="btn btn--ghost"
            onClick={() => setFinishOpen(false)}
          >
            Seguir entrenando
          </button>
          <button type="button" className="btn btn--primary" onClick={finishNow}>
            {stats.pending > 0 ? 'Finalizar igual' : 'Guardar sesión'}
          </button>
        </div>
      </Sheet>

      <Sheet
        open={exitOpen}
        onClose={() => setExitOpen(false)}
        title={exitMode === 'exit' ? 'Salir del entrenamiento' : 'Descartar sesión'}
        tone="light"
        size="auto"
      >
        {exitMode === 'exit' ? (
          <>
            <div className="dialog-copy">
              <p>
                La sesión queda guardada en este dispositivo y el cronómetro sigue
                corriendo. Podés retomarla desde Hoy.
              </p>
            </div>
            <div className="dialog-actions">
              <button
                type="button"
                className="btn btn--ghost"
                onClick={() => setExitOpen(false)}
              >
                Seguir entrenando
              </button>
              <button
                type="button"
                className="btn btn--primary"
                onClick={() => {
                  setExitOpen(false)
                  onClose()
                }}
              >
                Salir
              </button>
            </div>
            <button
              type="button"
              className="text-button text-button--danger sheet__danger-link"
              onClick={() => setExitMode('discard')}
            >
              Descartar esta sesión
            </button>
          </>
        ) : (
          <>
            <div className="dialog-copy">
              <p>
                Se pierde el cronómetro y el estado de los ejercicios de esta sesión.
                Los pesos que hayas ajustado se conservan.
              </p>
            </div>
            <div className="dialog-actions">
              <button
                type="button"
                className="btn btn--ghost"
                onClick={() => setExitMode('exit')}
              >
                Volver
              </button>
              <button
                type="button"
                className="btn btn--danger"
                onClick={() => {
                  setExitOpen(false)
                  onDiscard()
                }}
              >
                Descartar sesión
              </button>
            </div>
          </>
        )}
      </Sheet>
    </div>
  )
}
