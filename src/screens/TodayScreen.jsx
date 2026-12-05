import { Fragment, useEffect, useRef, useState } from 'react'
import {
  CalendarDays,
  Check,
  CornerUpLeft,
  Play,
  Smartphone,
  StickyNote,
  Timer,
  X,
} from 'lucide-react'
import CardioBar from '../components/CardioBar.jsx'
import EmptyRoutineState from '../components/EmptyRoutineState.jsx'
import ExerciseNoteInline from '../components/ExerciseNoteInline.jsx'
import ExerciseNoteSheet from '../components/ExerciseNoteSheet.jsx'
import PlateRing from '../components/PlateRing.jsx'
import ProgressPicker from '../components/ProgressPicker.jsx'
import RoutineRenewalCard from '../components/RoutineRenewalCard.jsx'
import SessionTimer from '../components/SessionTimer.jsx'
import Sheet from '../components/Sheet.jsx'
import { useToast } from '../components/Toast.jsx'
import WeightSheet from '../components/WeightSheet.jsx'
import {
  getCompletedDays,
  getEffectiveWeight,
  getWeek,
  sessionStats,
  shouldRenewRoutine,
  useStore,
} from '../state/store.jsx'
import { formatDuration, formatRelative, weightParts } from '../lib/format.js'
import { titleParts, totalSets } from '../lib/utils.js'

function clampedDay(index, daysCount) {
  return Math.max(0, Math.min(Number(index) || 0, Math.max(0, daysCount - 1)))
}

export default function TodayScreen({
  onStart,
  onOpenRoutine,
  onCreateManual,
  showInstallBanner = false,
  onInstallApp,
  onDismissInstallBanner,
}) {
  const { state, dispatch } = useStore()
  const { toast } = useToast()
  const [positionOpen, setPositionOpen] = useState(false)
  const [positionWeek, setPositionWeek] = useState(state.cursor.week)
  const [positionDay, setPositionDay] = useState(state.cursor.day)
  const [viewDay, setViewDay] = useState(state.cursor.day)
  const [dayDialog, setDayDialog] = useState(null)
  const [noteTarget, setNoteTarget] = useState(null)
  const [weightTarget, setWeightTarget] = useState(null)
  const activeRowRef = useRef(null)

  const week = getWeek(state)
  const daysCount = Math.max(1, week?.days.length || 1)
  const safeViewDay = clampedDay(viewDay, daysCount)
  const day = week?.days[safeViewDay] ?? week?.days[0] ?? null
  const completedDays = getCompletedDays(state)
  const parts = titleParts(day?.title ?? 'Entrenamiento')
  const lastSession = state.history[0]
  const hasExercises = Boolean(day?.exercises.length)
  const isTraining = Boolean(state.session)
  const trainingSession = isTraining ? state.session : null
  const viewingOther = safeViewDay !== state.cursor.day
  const renewalPending = shouldRenewRoutine(state)

  const clearedAt =
    Number(state.weekClears?.[`${state.cursor.month}-${state.cursor.week}`]) || 0
  const viewedHistory = state.history.find(
    (entry) =>
      entry.month === state.cursor.month &&
      entry.week === state.cursor.week &&
      entry.day === safeViewDay &&
      Number(entry.endedAt) > clearedAt,
  )
  const viewedSession =
    state.session?.week === state.cursor.week &&
    state.session?.day === safeViewDay
      ? state.session
      : null
  const viewedStats = viewedSession
    ? sessionStats(viewedSession)
    : {
        done: viewedHistory?.done ?? 0,
        total: viewedHistory?.total ?? day?.exercises.length ?? 0,
      }
  const progressPct = viewedStats.total
    ? Math.round((viewedStats.done / viewedStats.total) * 100)
    : 0

  function exerciseStatus(exercise, index) {
    if (viewedSession) return viewedSession.status[exercise.id] ?? 'pending'
    return viewedHistory?.exercises?.[index]?.status ?? 'pending'
  }

  const firstPendingIndex =
    day?.exercises.findIndex(
      (exercise, index) => exerciseStatus(exercise, index) !== 'done',
    ) ?? -1

  useEffect(() => {
    setViewDay(state.cursor.day)
  }, [
    state.cursor.month,
    state.cursor.week,
    state.cursor.day,
    state.history.length,
  ])

  useEffect(() => {
    if (!viewedSession?.activeId) return undefined
    const timer = window.setTimeout(() => {
      activeRowRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      })
    }, 140)
    return () => window.clearTimeout(timer)
  }, [viewedSession?.activeId, safeViewDay])

  if (!week?.days?.length) {
    return (
      <EmptyRoutineState
        onOpenImport={onOpenRoutine}
        onCreateManual={onCreateManual}
      />
    )
  }

  function requestDay(index) {
    if (isTraining) return
    if (!week?.days[index]) return
    if (index === safeViewDay) return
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
    toast(`Viendo Día ${index + 1} · ${week.days[index]?.title ?? ''}`)
  }

  function returnToCurrent() {
    setViewDay(state.cursor.day)
    toast(`Volviste al Día ${state.cursor.day + 1}`)
  }

  function openPosition(dayIndex = state.cursor.day) {
    if (isTraining) {
      toast('Terminá o descartá la sesión para cambiar de semana o día.')
      return
    }
    setPositionWeek(state.cursor.week)
    setPositionDay(clampedDay(dayIndex, daysCount))
    setPositionOpen(true)
  }

  function applyPosition() {
    const day = clampedDay(positionDay, daysCount)
    dispatch({
      type: 'SET_PROGRESS_POSITION',
      week: positionWeek,
      day,
    })
    setViewDay(day)
    setPositionOpen(false)
    toast(`Ahora vas por Semana ${positionWeek + 1} · Día ${day + 1}`)
  }

  function saveExerciseNote(note) {
    if (!noteTarget) return
    dispatch({
      type: 'SET_EXERCISE_NOTE',
      dayIndex: noteTarget.dayIndex,
      exerciseIndex: noteTarget.exerciseIndex,
      note,
    })
    setNoteTarget(null)
    toast(note ? 'Nota guardada' : 'Nota eliminada')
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
    <div
      className={`today${renewalPending ? ' has-renewal' : ''}${
        isTraining ? ' has-session-note' : ''
      }`}
    >
      {showInstallBanner && (
        <section className="install-banner" aria-label="Instalar CARGA">
          <div className="install-banner__text">
            <Smartphone size={17} aria-hidden="true" />
            <p>
              Instalá CARGA en tu celular para abrirla en un toque y entrenar sin
              internet.
            </p>
          </div>
          <div className="install-banner__actions">
            <button
              type="button"
              className="install-banner__cta"
              onClick={onInstallApp}
            >
              Instalar
            </button>
            <button
              type="button"
              className="install-banner__close"
              onClick={onDismissInstallBanner}
              aria-label="Cerrar aviso de instalación"
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        </section>
      )}

      <section className="hero" aria-labelledby="today-title">
        <div className="hero__grain" aria-hidden="true" />
        <div className="hero__top">
          <span className="hero__kicker">
            {viewingOther ? 'VIENDO OTRO DÍA' : 'RUTINA DE HOY'}
          </span>
          <PlateRing
            completedDays={[...completedDays]}
            total={week?.days.length || 1}
            className="hero__ring"
          />
        </div>

        <div className="position-head">
          <span className="position-head__month">MES {state.cursor.month}</span>
          <button
            type="button"
            className="week-switch"
            onClick={() => openPosition()}
            aria-label={`Cambiar semana. Semana actual ${state.cursor.week + 1} de ${state.plan.weeks.length}`}
          >
            <span className="week-switch__text">
              SEMANA {state.cursor.week + 1}
              <small> / {state.plan.weeks.length}</small>
            </span>
            <span className="week-bars" aria-hidden="true">
              {state.plan.weeks.map((item, index) => (
                <span
                  key={item.id}
                  className={index <= state.cursor.week ? 'is-active' : ''}
                />
              ))}
            </span>
          </button>
        </div>

        {viewingOther && (
          <button type="button" className="viewing-pill" onClick={returnToCurrent}>
            <CornerUpLeft size={15} aria-hidden="true" />
            <span>Viendo Día {safeViewDay + 1}</span>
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

        <button
          type="button"
          className={`day-focus${viewingOther ? ' is-viewing' : ''}`}
          onClick={() => openPosition(safeViewDay)}
          aria-label={`Cambiar día activo. Día ${safeViewDay + 1} de ${daysCount}`}
        >
          <span className="day-focus__top">
            <span className="day-focus__label">
              {viewingOther ? 'DÍA EN VISTA' : 'DÍA ACTUAL'}
            </span>
            <span className="day-focus__edit">Cambiar</span>
          </span>
          <span className="day-focus__main">
            <span className="day-focus__value">
              DÍA {safeViewDay + 1}
              <small> / {daysCount}</small>
            </span>
            <span className="day-focus__name">
              {day?.title ?? 'Entrenamiento'}
            </span>
          </span>
          <span className="day-focus__progress">
            <span className="day-focus__bar" aria-hidden="true">
              <span style={{ width: `${progressPct}%` }} />
            </span>
            <span className="day-focus__count">
              {viewedStats.done}/{viewedStats.total} ejercicios
            </span>
          </span>
        </button>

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

        <button type="button" className="hero__change" onClick={() => openPosition()}>
          <CalendarDays size={17} aria-hidden="true" />
          Cambiar semana y día
        </button>

        {state.cycleCompletedPrompt?.dismissed && (
          <div className="cycle-banner">
            <span>Completaste el ciclo anterior</span>
            <button
              type="button"
              className="text-button"
              onClick={() => dispatch({ type: 'OPEN_CYCLE_PROMPT' })}
            >
              Elegir cómo seguir
            </button>
          </div>
        )}
      </section>

      <RoutineRenewalCard onOpenRoutine={onOpenRoutine} />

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
              const status = exerciseStatus(exercise, index)
              const isDone = status === 'done'
              const isActive = viewedSession
                ? viewedSession.activeId === exercise.id && !isDone
                : firstPendingIndex === index && !isDone
              const hasNote = Boolean(exercise.note)

              return (
                <Fragment key={exercise.id}>
                  {showBlock && (
                    <li className="block-divider">
                      <span>{bloque}</span>
                    </li>
                  )}
                  <li
                    ref={isActive ? activeRowRef : null}
                    className={`preview__row${isActive ? ' is-active' : ''}${
                      isDone ? ' is-done' : ''
                    }`}
                    aria-current={isActive && isTraining ? 'step' : undefined}
                  >
                    <div className="preview__text">
                      <span className="preview__name-line">
                        {isActive && isTraining && (
                          <span className="preview__active-tag">Ahora</span>
                        )}
                        {isDone && (
                          <span className="preview__check" aria-label="Completado">
                            <Check size={13} strokeWidth={3} aria-hidden="true" />
                          </span>
                        )}
                        <span className="preview__name">{exercise.name}</span>
                      </span>
                      {hasNote && isActive && (
                        <ExerciseNoteInline
                          note={exercise.note}
                          tone="light"
                          className="preview__note-inline"
                        />
                      )}
                      <span className="preview__meta">
                        <span className="preview__sets">
                          {exercise.sets} × {exercise.reps}
                        </span>
                        {isActive ? (
                          <button
                            type="button"
                            className={`preview__weight preview__weight--button${
                              weight > 0 ? '' : ' is-empty'
                            }`}
                            onClick={() => setWeightTarget(exercise)}
                            aria-label={`Ajustar peso de ${exercise.name}. Peso actual ${weightValue.number} ${weightValue.unit}`}
                            title="Tocar para ajustar el peso"
                          >
                            {weightValue.number}
                            {weightValue.unit && <small>{weightValue.unit}</small>}
                          </button>
                        ) : (
                          <span
                            className={`preview__weight${
                              weight > 0 ? '' : ' is-empty'
                            }`}
                          >
                            {weightValue.number}
                            {weightValue.unit && <small>{weightValue.unit}</small>}
                          </span>
                        )}
                      </span>
                      {hasNote && !isActive && (
                        <span className="preview__note-preview">
                          {exercise.note}
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      className={`preview__note-icon${
                        hasNote ? ' has-note' : ''
                      }`}
                      onClick={() =>
                        setNoteTarget({
                          dayIndex: safeViewDay,
                          exerciseIndex: index,
                          exercise,
                        })
                      }
                      aria-label={`${
                        hasNote ? 'Editar' : 'Agregar'
                      } nota de ${exercise.name}`}
                      title={hasNote ? exercise.note : 'Agregar nota'}
                    >
                      <StickyNote size={15} aria-hidden="true" />
                    </button>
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

        {state.cardioEnabled && isTraining && trainingSession && (
          <CardioBar
            session={trainingSession}
            dispatch={dispatch}
            history={state.history}
            tone="light"
          />
        )}
      </section>

      <section className="today__cardio" aria-labelledby="today-cardio-title">
        <div
          className={`plan__action${
            state.cardioEnabled ? ' plan__action--cardio' : ''
          }`}
        >
          <h2 id="today-cardio-title">Cardio al finalizar entrenamiento</h2>
          <p>
            Si está activo, podés sumar un bloque de cardio al final de cada
            sesión y anotar tipo, minutos y si lo completaste.
          </p>
          <div
            className="segmented segmented--inline"
            role="group"
            aria-label="Cardio al finalizar entrenamiento"
          >
            <button
              type="button"
              className={`segmented__option${
                state.cardioEnabled ? '' : ' is-active'
              }`}
              onClick={() =>
                dispatch({ type: 'SET_CARDIO_ENABLED', enabled: false })
              }
              aria-pressed={!state.cardioEnabled}
              disabled={isTraining}
            >
              No
            </button>
            <button
              type="button"
              className={`segmented__option${
                state.cardioEnabled ? ' is-active' : ''
              }`}
              onClick={() =>
                dispatch({ type: 'SET_CARDIO_ENABLED', enabled: true })
              }
              aria-pressed={Boolean(state.cardioEnabled)}
              disabled={isTraining}
            >
              Sí
            </button>
          </div>
        </div>
      </section>

      {isTraining && (
        <section className="session-note" aria-label="Nota del día">
          <label className="field">
            <span className="field__label">
              Nota del día / sensaciones (opcional)
            </span>
            <textarea
              value={state.session.note ?? ''}
              onChange={(event) =>
                dispatch({ type: 'SET_SESSION_NOTE', note: event.target.value })
              }
              maxLength={240}
              rows={2}
              placeholder="Ej. Buena energía, el hombro molestó un poco en press."
            />
          </label>
        </section>
      )}

      <div className="cta-dock">
        {isTraining && (
          <p className="cta-dock__session">
            <Timer size={15} aria-hidden="true" />
            Sesión en curso
            <SessionTimer
              startedAt={
                state.session.workoutStartedAt ?? state.session.startedAt
              }
            />
          </p>
        )}
        <button
          type="button"
          className="btn btn--primary btn--block btn--cta"
          onClick={() => onStart(isTraining ? undefined : safeViewDay)}
          disabled={!hasExercises && !isTraining}
        >
          <Play size={21} fill="currentColor" aria-hidden="true" />
          {isTraining ? 'Continuar entrenamiento' : 'Comenzar entrenamiento'}
        </button>
      </div>

      <Sheet
        open={positionOpen}
        onClose={() => setPositionOpen(false)}
        title="Cambiar semana y día"
        subtitle={`Mes ${state.cursor.month} · Semana ${state.cursor.week + 1} de ${state.plan.weeks.length}`}
        tone="light"
        size="auto"
      >
        {isTraining && (
          <div className="notice notice--dark">
            <p>
              Tenés una sesión en curso. Para cambiar de semana o día, primero
              terminala o descartala.
            </p>
            <button type="button" className="text-button" onClick={() => onStart()}>
              Volver al entrenamiento
            </button>
          </div>
        )}

        <ProgressPicker
          week={positionWeek}
          day={clampedDay(positionDay, daysCount)}
          daysCount={daysCount}
          onWeekChange={setPositionWeek}
          onDayChange={setPositionDay}
          title="Tu posición actual"
          hint="Usá esta posición para entrenar y avanzar en la rutina."
        />

        <div className="dialog-actions">
          <button
            type="button"
            className="btn btn--ghost"
            onClick={() => setPositionOpen(false)}
          >
            Cancelar
          </button>
          <button
            type="button"
            className="btn btn--primary"
            onClick={applyPosition}
            disabled={isTraining}
          >
            Ir a Semana {positionWeek + 1} · Día{' '}
            {clampedDay(positionDay, daysCount) + 1}
          </button>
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

      <ExerciseNoteSheet
        open={Boolean(noteTarget)}
        exerciseName={noteTarget?.exercise?.name ?? ''}
        note={noteTarget?.exercise?.note ?? ''}
        onSave={saveExerciseNote}
        onClose={() => setNoteTarget(null)}
      />

      {weightTarget && (
        <WeightSheet
          exercise={weightTarget}
          value={getEffectiveWeight(state, weightTarget)}
          onSave={(value) =>
            dispatch({ type: 'SET_WEIGHT', key: weightTarget.key, value })
          }
          onClose={() => setWeightTarget(null)}
        />
      )}
    </div>
  )
}
