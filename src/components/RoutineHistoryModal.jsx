import { useEffect, useId, useMemo, useState } from 'react'
import {
  ArrowLeft,
  CalendarDays,
  ChevronRight,
  History,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react'
import {
  dateValue,
  formatDateTime,
  formatShortDate,
  formatWeight,
} from '../lib/format.js'
import { useStore } from '../state/store.jsx'
import { trackRoutineLoad } from '../lib/supabase.js'
import { useToast } from './Toast.jsx'

export default function RoutineHistoryModal({ open = false, onClose }) {
  const { state, dispatch, user, deleteArchivedRoutine } = useStore()
  const { toast } = useToast()
  const [selectedId, setSelectedId] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const titleId = useId()
  const confirmTitleId = useId()

  const routines = useMemo(() => {
    const list = Array.isArray(state.routineHistory) ? state.routineHistory : []
    return list
      .filter((routine) => routine && typeof routine === 'object')
      .slice()
      .sort(
        (a, b) => dateValue(b.archivedAt) - dateValue(a.archivedAt),
      )
  }, [state.routineHistory])
  const selected = routines.find((routine) => routine.id === selectedId) ?? null
  const selectedDays = Array.isArray(selected?.days) ? selected.days : []

  useEffect(() => {
    if (!open) {
      setSelectedId(null)
      setDeleteTarget(null)
    }
  }, [open])

  useEffect(() => {
    if (!open) return undefined
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previous
    }
  }, [open])

  useEffect(() => {
    if (!open) return undefined

    function handleKeyDown(event) {
      if (event.key !== 'Escape') return
      if (deleteTarget) setDeleteTarget(null)
      else onClose?.()
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [open, deleteTarget, onClose])

  if (!open) return null

  function reuseRoutine() {
    if (!selected) return
    const days = selectedDays.map((day, dayIndex) => ({
      name: day?.title ?? day?.name ?? `Día ${dayIndex + 1}`,
      exercises: (Array.isArray(day?.exercises) ? day.exercises : []).map(
        (exercise) => {
          const weight =
            Number(exercise?.weight ?? exercise?.baseWeight ?? exercise?.peso) ||
            0
          return {
            ...exercise,
            name: String(exercise?.name ?? '').trim() || 'Ejercicio',
            sets: Math.max(1, Math.round(Number(exercise?.sets) || 1)),
            reps: String(exercise?.reps ?? '10').trim() || '10',
            baseWeight: weight,
            peso: weight,
            nota: exercise?.notes ?? exercise?.note ?? '',
          }
        },
      ),
    }))

    if (!days.length) {
      toast('Esta rutina archivada no tiene días para restaurar.')
      return
    }

    dispatch({
      type: 'REPLACE_ROUTINE',
      days,
      weekIndex: 0,
      dayIndex: 0,
    })
    void trackRoutineLoad({ user, days, source: 'restore' })
    toast('Rutina restaurada. Los pesos vuelven a tu plan activo.')
    onClose?.()
  }

  function confirmDelete() {
    if (!deleteTarget) return
    const target = deleteTarget
    setDeleteTarget(null)
    if (deleteArchivedRoutine) {
      void deleteArchivedRoutine(target.id)
    } else {
      dispatch({ type: 'DELETE_ARCHIVED_ROUTINE', id: target.id })
    }
    if (selectedId === target.id) setSelectedId(null)
    toast('Rutina eliminada del historial')
  }

  return (
    <div className="routine-history-backdrop theme-carbon" role="presentation">
      <section
        className="routine-history"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <header className="routine-history__head">
          <div>
            <span className="routine-history__kicker">
              {selected ? 'Rutina archivada' : 'Historial permanente'}
            </span>
            <h2 id={titleId}>
              {selected ? selected.label || 'Rutina archivada' : 'Historial de rutinas'}
            </h2>
            <p>
              {selected
                ? [
                    formatShortDate(selected.archivedAt) || 'Fecha sin registrar',
                    `${selectedDays.length} ${
                      selectedDays.length === 1 ? 'día' : 'días'
                    }`,
                  ].join(' · ')
                : `${routines.length} ${
                    routines.length === 1 ? 'rutina archivada' : 'rutinas archivadas'
                  }`}
            </p>
          </div>
          <button
            type="button"
            className="icon-button icon-button--small"
            onClick={onClose}
            aria-label="Cerrar historial de rutinas"
          >
            <X size={19} aria-hidden="true" />
          </button>
        </header>

        <div className="routine-history__body">
          {selected ? (
            <>
              <button
                type="button"
                className="text-button routine-history__back"
                onClick={() => setSelectedId(null)}
              >
                <ArrowLeft size={16} aria-hidden="true" />
                Volver a la lista
              </button>

              <div className="routine-history__detail-tools">
                <span className="routine-history__weeks">
                  {Number(selected.weeksCompleted) || 0} de 4 semanas completadas
                </span>
                <button
                  type="button"
                  className="btn btn--ghost btn--small"
                  onClick={reuseRoutine}
                  disabled={!selectedDays.length}
                >
                  <RotateCcw size={16} aria-hidden="true" />
                  Volver a usar esta rutina
                </button>
                <button
                  type="button"
                  className="icon-button icon-button--small icon-button--danger"
                  onClick={() => setDeleteTarget(selected)}
                  aria-label={`Eliminar ${selected.label || 'rutina archivada'}`}
                >
                  <Trash2 size={17} aria-hidden="true" />
                </button>
              </div>

              <div className="routine-history__days">
                {selectedDays.map((day, dayIndex) => {
                  const exercises = Array.isArray(day?.exercises)
                    ? day.exercises
                    : []
                  const title = day?.title ?? day?.name ?? `Día ${dayIndex + 1}`

                  return (
                    <article
                      className="routine-history-day"
                      key={day?.id ?? `dia-${dayIndex}`}
                    >
                      <header>
                        <span>Día {dayIndex + 1}</span>
                        <h3>{title}</h3>
                        <small>
                          {exercises.length}{' '}
                          {exercises.length === 1 ? 'ejercicio' : 'ejercicios'}
                        </small>
                      </header>

                      {exercises.length ? (
                        <ul>
                          {exercises.map((exercise, exerciseIndex) => {
                            const notes =
                              exercise?.notes?.trim() ||
                              exercise?.note?.trim() ||
                              ''
                            const weight =
                              Number(
                                exercise?.weight ?? exercise?.baseWeight,
                              ) || 0
                            return (
                              <li
                                key={
                                  exercise?.id ??
                                  `${dayIndex}-${exerciseIndex}`
                                }
                              >
                                <div className="routine-history-day__text">
                                  <strong>
                                    {exercise?.name || 'Ejercicio'}
                                  </strong>
                                  <span>
                                    {exercise?.sets} × {exercise?.reps}
                                  </span>
                                  {notes && <p>{notes}</p>}
                                </div>
                                <span className="routine-history-day__weight">
                                  {formatWeight(weight)}
                                </span>
                              </li>
                            )
                          })}
                        </ul>
                      ) : (
                        <p className="empty-copy">
                          Este día no tenía ejercicios.
                        </p>
                      )}
                    </article>
                  )
                })}
              </div>
            </>
          ) : routines.length ? (
            <ul className="routine-history__list">
              {routines.map((routine, routineIndex) => {
                const routineDays = Array.isArray(routine.days)
                  ? routine.days
                  : []
                const routineId = routine.id ?? `rutina-${routineIndex}`
                const routineLabel =
                  routine.label || 'Rutina archivada'
                const archivedLabel =
                  formatDateTime(routine.archivedAt) || 'Fecha sin registrar'

                return (
                  <li key={routineId} className="routine-history__item">
                    <button
                      type="button"
                      className="routine-history__row"
                      onClick={() => setSelectedId(routineId)}
                    >
                      <span className="routine-history__icon" aria-hidden="true">
                        <History size={18} />
                      </span>
                      <span className="routine-history__row-text">
                        <strong>{routineLabel}</strong>
                        <span>
                          <CalendarDays size={13} aria-hidden="true" />
                          {archivedLabel} · {routineDays.length}{' '}
                          {routineDays.length === 1 ? 'día' : 'días'} ·{' '}
                          {Number(routine.weeksCompleted) || 0} sem.
                        </span>
                      </span>
                      <ChevronRight size={18} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="icon-button icon-button--small icon-button--danger"
                      onClick={() => setDeleteTarget(routine)}
                      aria-label={`Eliminar ${routineLabel}`}
                    >
                      <Trash2 size={17} aria-hidden="true" />
                    </button>
                  </li>
                )
              })}
            </ul>
          ) : (
            <div className="routine-history__empty">
              <History size={22} aria-hidden="true" />
              <p>
                Todavía no hay rutinas archivadas. Cuando termines un bloque o
                cargues una rutina nueva, la anterior queda guardada acá.
              </p>
            </div>
          )}
        </div>
      </section>

      {deleteTarget && (
        <div className="routine-delete-backdrop theme-carbon" role="presentation">
          <section
            className="routine-delete"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby={confirmTitleId}
          >
            <span className="routine-delete__icon" aria-hidden="true">
              <Trash2 size={20} />
            </span>
            <h3 id={confirmTitleId}>¿Eliminar esta rutina archivada?</h3>
            <p>
              Vas a eliminar definitivamente{' '}
              <strong>{deleteTarget.label || 'esta rutina'}</strong>,
              junto con sus anotaciones y pesos registrados en ese bloque. Esta
              acción no se puede deshacer.
            </p>
            <div className="routine-delete__actions">
              <button
                type="button"
                className="btn btn--ghost"
                onClick={() => setDeleteTarget(null)}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="btn routine-delete__confirm"
                onClick={confirmDelete}
              >
                Sí, eliminar definitivamente
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  )
}
