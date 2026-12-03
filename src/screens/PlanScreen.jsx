import { Fragment, useEffect, useState } from 'react'
import {
  ChevronDown,
  ChevronUp,
  Eraser,
  FilePlus2,
  Pencil,
  Plus,
  StickyNote,
  Timer,
  Trash2,
} from 'lucide-react'
import EmptyRoutineState from '../components/EmptyRoutineState.jsx'
import ExerciseEditor from '../components/ExerciseEditor.jsx'
import ExerciseNoteSheet from '../components/ExerciseNoteSheet.jsx'
import RecommendedBadge from '../components/RecommendedBadge.jsx'
import RoutineRenewalCard from '../components/RoutineRenewalCard.jsx'
import Sheet from '../components/Sheet.jsx'
import { useToast } from '../components/Toast.jsx'
import { getEffectiveWeight, useStore } from '../state/store.jsx'
import { MAX_DAYS } from '../lib/schema.js'
import { formatWeight } from '../lib/format.js'

export default function PlanScreen({
  onOpenSession,
  onOpenRoutine,
  onCreateManual,
  editDayRequest,
  onEditRequestHandled,
}) {
  const { state, dispatch } = useStore()
  const { toast } = useToast()
  const week = state.plan.weeks[0]
  const [openDays, setOpenDays] = useState(() => new Set([week.days[state.cursor.day]?.id]))
  const [editorTarget, setEditorTarget] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [noteTarget, setNoteTarget] = useState(null)
  const [clearOpen, setClearOpen] = useState(false)

  const sessionActive = Boolean(state.session)
  const totalExercises = week.days.reduce(
    (sum, day) => sum + day.exercises.length,
    0,
  )
  const canAddDay = week.days.length < MAX_DAYS

  useEffect(() => {
    const focusDay = state.plan.weeks[0].days[state.cursor.day]
    if (focusDay) setOpenDays(new Set([focusDay.id]))
  }, [state.cursor.day]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!editDayRequest || !week.days.length) return
    const target =
      week.days.find((day) => day.id === editDayRequest.dayId) ?? week.days[0]
    if (!target) return
    setOpenDays(new Set([target.id]))
    setEditorTarget({ dayId: target.id })
    onEditRequestHandled?.()
  }, [editDayRequest, week.days.length]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!week.days.length) {
    return (
      <EmptyRoutineState
        onOpenImport={onOpenRoutine}
        onCreateManual={onCreateManual}
      />
    )
  }

  function toggleDay(dayId) {
    setOpenDays((current) => {
      const next = new Set(current)
      if (next.has(dayId)) next.delete(dayId)
      else next.add(dayId)
      return next
    })
  }

  function addDay() {
    dispatch({ type: 'ADD_DAY' })
    toast('Día agregado. Tocá Editar para ponerle nombre y ejercicios.')
  }

  function requestDeleteDay(day, dayIndex) {
    if (sessionActive) return
    if (day.exercises.length) {
      setDeleteTarget({ dayId: day.id, dayIndex, day })
      return
    }
    dispatch({ type: 'DELETE_DAY', weekId: week.id, dayId: day.id })
    toast(`Día ${dayIndex + 1} eliminado`)
  }

  function confirmDeleteDay() {
    if (!deleteTarget) return
    dispatch({
      type: 'DELETE_DAY',
      weekId: week.id,
      dayId: deleteTarget.dayId,
    })
    toast(`Día ${deleteTarget.dayIndex + 1} eliminado`)
    setDeleteTarget(null)
  }

  function confirmClearWeek() {
    dispatch({ type: 'CLEAR_WEEK' })
    setClearOpen(false)
    toast('Semana limpia. Los días, pesos e historial se conservan.')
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

  return (
    <div className="plan">
      <header className="screen-head">
        <div>
          <h1>Planificación</h1>
          <p>
            Rutina única de {week.days.length} días · {totalExercises} ejercicios
          </p>
        </div>
      </header>

      <RoutineRenewalCard onOpenRoutine={onOpenRoutine} />

      {sessionActive && (
        <div className="notice notice--dark">
          <p>
            <Timer size={16} aria-hidden="true" />
            Hay una sesión en curso. Terminá o descartala para editar el plan.
          </p>
          <button type="button" className="text-button" onClick={onOpenSession}>
            Ir al entrenamiento
          </button>
        </div>
      )}

      <div className="plan-days">
        {week.days.map((day, dayIndex) => {
          const open = openDays.has(day.id)
          const isCurrent = state.cursor.day === dayIndex
          const sets = day.exercises.reduce((sum, item) => sum + item.sets, 0)

          return (
            <section
              className={`plan-day${isCurrent ? ' is-current' : ''}`}
              key={day.id}
              data-open={open ? 'true' : 'false'}
            >
              <div className="plan-day__bar">
                <button
                  type="button"
                  className="plan-day__toggle"
                  onClick={() => toggleDay(day.id)}
                  aria-expanded={open}
                >
                  <span className="plan-day__index">Día {dayIndex + 1}</span>
                  <span className="plan-day__name">{day.title}</span>
                  <span className="plan-day__meta">
                    {day.exercises.length} ejercicios · {sets} series
                    {isCurrent ? ' · toca hoy' : ''}
                  </span>
                  <span className="plan-day__chevron" aria-hidden="true">
                    {open ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
                  </span>
                </button>

                <button
                  type="button"
                  className="btn btn--ghost btn--small plan-day__edit"
                  onClick={() => setEditorTarget({ dayId: day.id })}
                  disabled={sessionActive}
                  aria-label={`Editar Día ${dayIndex + 1}, ${day.title}`}
                >
                  <Pencil size={16} aria-hidden="true" />
                  Editar
                </button>

                <button
                  type="button"
                  className="icon-button icon-button--small icon-button--danger plan-day__delete"
                  onClick={() => requestDeleteDay(day, dayIndex)}
                  disabled={sessionActive}
                  aria-label={`Eliminar Día ${dayIndex + 1}, ${day.title}`}
                >
                  <Trash2 size={17} aria-hidden="true" />
                </button>
              </div>

              <div className="plan-day__list">
                {day.exercises.length ? (
                  <ul>
                    {day.exercises.map((exercise, index) => {
                      const bloque = exercise.bloque?.trim() ?? ''
                      const previousBloque =
                        day.exercises[index - 1]?.bloque?.trim() ?? ''
                      const showBlock =
                        Boolean(bloque) && bloque !== previousBloque
                      const weight = getEffectiveWeight(state, exercise)
                      const hasNote = Boolean(exercise.note)

                      return (
                        <Fragment key={exercise.id}>
                          {showBlock && (
                            <li className="block-divider block-divider--plan">
                              <span>{bloque}</span>
                            </li>
                          )}
                          <li className="plan-ex">
                            <div className="plan-ex__main">
                              <span className="plan-ex__name">{exercise.name}</span>
                              <span className="plan-ex__sets">
                                {exercise.sets} × {exercise.reps}
                              </span>
                              {hasNote && (
                                <span className="plan-ex__note-preview">
                                  {exercise.note}
                                </span>
                              )}
                            </div>
                            <span
                              className={`plan-ex__weight${
                                weight > 0 ? '' : ' is-empty'
                              }`}
                            >
                              {weight > 0 ? formatWeight(weight) : '—'}
                            </span>
                            <button
                              type="button"
                              className={`plan-ex__note-icon${
                                hasNote ? ' has-note' : ''
                              }`}
                              onClick={() =>
                                setNoteTarget({
                                  dayIndex,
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
                    Sin ejercicios. Editá el día para agregar el primero.
                  </p>
                )}
              </div>
            </section>
          )
        })}
      </div>

      <button
        type="button"
        className="btn btn--ghost btn--block plan__add-day"
        onClick={addDay}
        disabled={!canAddDay || sessionActive}
      >
        <Plus size={19} aria-hidden="true" />
        {canAddDay ? 'Agregar día' : `Máximo ${MAX_DAYS} días`}
      </button>

      <section className="plan__manage" aria-label="Acciones de la rutina">
        <div className="plan__action">
          <h2>Limpiar semana</h2>
          <p>
            Destilda los días completados de la semana actual para arrancar
            limpia. Conserva días, ejercicios, pesos e historial.
          </p>
          <button
            type="button"
            className="btn btn--ghost"
            onClick={() => setClearOpen(true)}
            disabled={sessionActive}
          >
            <Eraser size={18} aria-hidden="true" />
            Limpiar semana
          </button>
        </div>

        <div className="plan__action plan__action--accent">
          <div className="plan__action-head">
            <h2>Nueva rutina / Importar</h2>
            <RecommendedBadge />
          </div>
          <p>
            Cargá una rutina nueva con IA, Excel/CSV o creala desde cero.
          </p>
          <button
            type="button"
            className="btn btn--yellow"
            onClick={() => onOpenRoutine?.()}
            disabled={sessionActive}
          >
            <FilePlus2 size={18} aria-hidden="true" />
            Nueva rutina / Importar
          </button>
        </div>

        <div className={`plan__action${state.cardioEnabled ? ' plan__action--cardio' : ''}`}>
          <h2>Cardio</h2>
          <p>
            Sumá un bloque al final de cada sesión para anotar tipo, minutos y si
            lo completaste.
          </p>
          <div
            className="segmented segmented--inline"
            role="group"
            aria-label="Incluir cardio"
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
              disabled={sessionActive}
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
              disabled={sessionActive}
            >
              Sí
            </button>
          </div>
        </div>
      </section>

      {editorTarget && (
        <ExerciseEditor
          open
          weekId={week.id}
          dayId={editorTarget.dayId}
          onClose={() => setEditorTarget(null)}
        />
      )}

      <ExerciseNoteSheet
        open={Boolean(noteTarget)}
        exerciseName={noteTarget?.exercise?.name ?? ''}
        note={noteTarget?.exercise?.note ?? ''}
        onSave={saveExerciseNote}
        onClose={() => setNoteTarget(null)}
      />

      <Sheet
        open={clearOpen}
        onClose={() => setClearOpen(false)}
        title="Limpiar semana"
        tone="light"
        size="auto"
      >
        <div className="dialog-copy">
          <p>
            Se destildan los días completados de la{' '}
            <strong>Semana {state.cursor.week + 1}</strong> para arrancar limpia.
          </p>
          <p>
            Se conservan los días, los ejercicios, los pesos y las{' '}
            {state.history.length} sesiones del historial.
          </p>
        </div>
        <div className="dialog-actions">
          <button
            type="button"
            className="btn btn--ghost"
            onClick={() => setClearOpen(false)}
          >
            Cancelar
          </button>
          <button
            type="button"
            className="btn btn--primary"
            onClick={confirmClearWeek}
          >
            Limpiar semana
          </button>
        </div>
      </Sheet>

      <Sheet
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title={`Eliminar Día ${(deleteTarget?.dayIndex ?? 0) + 1}`}
        tone="light"
        size="auto"
      >
        {deleteTarget && (
          <>
            <div className="dialog-copy">
              <p>
                Se elimina <strong>{deleteTarget.day.title}</strong> con{' '}
                {deleteTarget.day.exercises.length} ejercicios. No se puede
                deshacer.
              </p>
              <p>Los pesos y el historial se conservan.</p>
            </div>
            <div className="dialog-actions">
              <button
                type="button"
                className="btn btn--ghost"
                onClick={() => setDeleteTarget(null)}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="btn btn--danger"
                onClick={confirmDeleteDay}
              >
                Eliminar día
              </button>
            </div>
          </>
        )}
      </Sheet>
    </div>
  )
}
