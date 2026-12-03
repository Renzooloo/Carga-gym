import { Fragment, useEffect, useState } from 'react'
import {
  ChevronDown,
  ChevronUp,
  Pencil,
  RotateCcw,
  Timer,
} from 'lucide-react'
import ExerciseEditor from '../components/ExerciseEditor.jsx'
import Sheet from '../components/Sheet.jsx'
import { useToast } from '../components/Toast.jsx'
import { getEffectiveWeight, useStore } from '../state/store.jsx'
import { formatWeight } from '../lib/format.js'

export default function PlanScreen({ onOpenSession }) {
  const { state, dispatch } = useStore()
  const { toast } = useToast()
  const week = state.plan.weeks[0]
  const [openDays, setOpenDays] = useState(() => new Set([week.days[state.cursor.day]?.id]))
  const [editorTarget, setEditorTarget] = useState(null)
  const [resetOpen, setResetOpen] = useState(false)

  const sessionActive = Boolean(state.session)
  const totalExercises = week.days.reduce(
    (sum, day) => sum + day.exercises.length,
    0,
  )

  useEffect(() => {
    const focusDay = state.plan.weeks[0].days[state.cursor.day]
    if (focusDay) setOpenDays(new Set([focusDay.id]))
  }, [state.cursor.day]) // eslint-disable-line react-hooks/exhaustive-deps

  function toggleDay(dayId) {
    setOpenDays((current) => {
      const next = new Set(current)
      if (next.has(dayId)) next.delete(dayId)
      else next.add(dayId)
      return next
    })
  }

  function confirmReset() {
    dispatch({ type: 'RESET_PLAN' })
    setResetOpen(false)
    toast('Planificación reiniciada')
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

                      return (
                        <Fragment key={exercise.id}>
                          {showBlock && (
                            <li className="block-divider block-divider--plan">
                              <span>{bloque}</span>
                            </li>
                          )}
                          <li>
                            <span className="plan-ex__name">{exercise.name}</span>
                            <span className="plan-ex__meta">
                              {exercise.sets} × {exercise.reps}
                            </span>
                            <span className="plan-ex__weight">
                              {formatWeight(getEffectiveWeight(state, exercise))}
                            </span>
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

      <section className="plan__reset">
        <div>
          <h2>Reiniciar planificación</h2>
          <p>
            Vuelve a la rutina definitiva de 3 días. Se borran los pesos actuales
            y la sesión en curso. El historial se conserva.
          </p>
        </div>
        <button
          type="button"
          className="btn btn--ghost btn--danger-text"
          onClick={() => setResetOpen(true)}
          disabled={sessionActive}
        >
          <RotateCcw size={18} aria-hidden="true" />
          Reiniciar plan
        </button>
      </section>

      {editorTarget && (
        <ExerciseEditor
          open
          weekId={week.id}
          dayId={editorTarget.dayId}
          onClose={() => setEditorTarget(null)}
        />
      )}

      <Sheet
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        title="Reiniciar planificación"
        tone="light"
        size="auto"
      >
        <div className="dialog-copy">
          <p>
            Se reemplaza la rutina por la versión definitiva de 3 días y se borran
            los pesos actuales. Las {state.history.length} sesiones del historial se
            conservan.
          </p>
        </div>
        <div className="dialog-actions">
          <button type="button" className="btn btn--ghost" onClick={() => setResetOpen(false)}>
            Cancelar
          </button>
          <button type="button" className="btn btn--danger" onClick={confirmReset}>
            Reiniciar
          </button>
        </div>
      </Sheet>
    </div>
  )
}
