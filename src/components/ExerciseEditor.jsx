import { useEffect, useRef, useState } from 'react'
import {
  ArrowDown,
  ArrowUp,
  ChevronLeft,
  History,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react'
import Sheet from './Sheet.jsx'
import { useToast } from './Toast.jsx'
import { getDayById, getEffectiveWeight, useStore } from '../state/store.jsx'
import {
  collectUserExercises,
  searchExercises,
} from '../data/exercisesCatalog.js'
import { formatWeight } from '../lib/format.js'
import { findLastExerciseWeight } from '../lib/exerciseWeights.js'
import { parseWeightInput } from '../lib/utils.js'

const EMPTY_FORM = {
  name: '',
  sets: '4',
  reps: '10-12',
  weight: '0',
  note: '',
  bloque: '',
}

const BLOQUE_SUGGESTIONS = [
  'Calentamiento',
  'Pecho',
  'Tríceps',
  'Espalda',
  'Bíceps',
  'Hombros',
  'Piernas',
  'Abdomen',
  'Cardio',
]

export default function ExerciseEditor({ open, weekId, dayId, onClose }) {
  const { state, dispatch } = useStore()
  const { toast } = useToast()
  const [title, setTitle] = useState('')
  const [view, setView] = useState('list')
  const [form, setForm] = useState(EMPTY_FORM)
  const [editingId, setEditingId] = useState(null)
  const [errors, setErrors] = useState({})
  const [deleteId, setDeleteId] = useState(null)
  const [suggestionsOpen, setSuggestionsOpen] = useState(false)
  const nameRef = useRef(null)

  const weekIndex = state.plan.weeks.findIndex((week) => week.id === weekId)
  const week = state.plan.weeks[weekIndex]
  const dayIndex = week?.days.findIndex((item) => item.id === dayId) ?? -1
  const day = getDayById(state, weekId, dayId)

  useEffect(() => {
    if (!open) return
    setTitle(day?.title ?? '')
    setView('list')
    setDeleteId(null)
    setErrors({})
  }, [open, dayId]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (view === 'form') {
      window.setTimeout(() => nameRef.current?.focus(), 80)
    }
  }, [view])

  if (!day) return null

  const suggestions = suggestionsOpen
    ? searchExercises(form.name, collectUserExercises(state))
    : []
  const lastKnownWeight =
    view === 'form' ? findLastExerciseWeight(state, form.name) : null
  const currentWeightValue = parseWeightInput(form.weight)
  const showLastWeight =
    lastKnownWeight !== null &&
    lastKnownWeight > 0 &&
    (currentWeightValue === null || currentWeightValue <= 0)

  function commitTitle() {
    const clean = title.trim()
    if (clean && clean !== day.title) {
      dispatch({ type: 'UPDATE_DAY_TITLE', weekId, dayId, title: clean })
    } else if (!clean) {
      setTitle(day.title)
    }
  }

  function handleClose() {
    commitTitle()
    onClose()
  }

  function openForm(exercise = null) {
    if (exercise) {
      setEditingId(exercise.id)
      setForm({
        name: exercise.name,
        sets: String(exercise.sets),
        reps: exercise.reps,
        weight: String(getEffectiveWeight(state, exercise)).replace('.', ','),
        note: exercise.note,
        bloque: exercise.bloque ?? '',
      })
    } else {
      setEditingId(null)
      setForm(EMPTY_FORM)
    }
    setErrors({})
    setSuggestionsOpen(false)
    setView('form')
  }

  function closeForm() {
    setView('list')
    setEditingId(null)
    setErrors({})
    setSuggestionsOpen(false)
  }

  function saveForm(event) {
    event.preventDefault()
    const nextErrors = {}
    const name = form.name.trim()
    const reps = form.reps.trim()
    const sets = Number(form.sets)
    const weight = parseWeightInput(form.weight)
    const bloque = form.bloque.trim()

    if (!name) nextErrors.name = 'Poné un nombre.'
    if (!Number.isInteger(sets) || sets < 1 || sets > 20) {
      nextErrors.sets = 'Entre 1 y 20.'
    }
    if (!reps) nextErrors.reps = 'Poné las repeticiones.'
    if (weight === null || weight < 0 || weight > 500) {
      nextErrors.weight = 'Entre 0 y 500 kg.'
    }

    if (Object.keys(nextErrors).length) {
      setErrors(nextErrors)
      return
    }

    if (editingId) {
      const exercise = day.exercises.find((item) => item.id === editingId)
      dispatch({
        type: 'UPDATE_EXERCISE',
        weekId,
        dayId,
        exerciseId: editingId,
        patch: { name, sets, reps, note: form.note, bloque },
      })
      if (exercise) {
        dispatch({ type: 'SET_WEIGHT', key: exercise.key, value: weight })
      }
      toast('Ejercicio actualizado')
    } else {
      dispatch({
        type: 'ADD_EXERCISE',
        weekId,
        dayId,
        exercise: {
          name,
          sets,
          reps,
          weight,
          note: form.note,
          bloque,
        },
      })
      toast('Ejercicio agregado')
    }

    setView('list')
    setEditingId(null)
    setErrors({})
    setSuggestionsOpen(false)
  }

  function removeExercise(exercise) {
    dispatch({ type: 'DELETE_EXERCISE', weekId, dayId, exerciseId: exercise.id })
    setDeleteId(null)
    toast(`${exercise.name} eliminado`)
  }

  function chooseSuggestion(suggestion) {
    setForm((current) => ({
      ...current,
      name: suggestion.name,
      bloque: current.bloque.trim() ? current.bloque : suggestion.group || '',
    }))
    setSuggestionsOpen(false)
    nameRef.current?.focus()
  }

  return (
    <Sheet
      open={open}
      onClose={handleClose}
      title={`Editar Día ${dayIndex + 1}`}
      subtitle={
        weekIndex === 0 ? 'Se aplica a todas las semanas' : `Semana ${weekIndex + 1}`
      }
      tone="light"
      size="tall"
      className="editor-sheet"
    >
      {view === 'list' ? (
        <div className="editor">
          <label className="field">
            <span className="field__label">Nombre del día</span>
            <input
              type="text"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              onBlur={commitTitle}
              maxLength={60}
              placeholder="Ej. Pecho y Tríceps"
            />
            <span className="field__hint">
              Se muestra como título del día en Hoy y Plan.
            </span>
          </label>

          <div className="editor__section-head">
            <div>
              <h3>Ejercicios</h3>
              <p>
                {day.exercises.length} ejercicios · {day.exercises.reduce((sum, item) => sum + item.sets, 0)} series
              </p>
            </div>
            <button type="button" className="btn btn--primary btn--small" onClick={() => openForm()}>
              <Plus size={18} aria-hidden="true" />
              Agregar
            </button>
          </div>

          {day.exercises.length ? (
            <ul className="editor-list">
              {day.exercises.map((exercise, index) => (
                <li key={exercise.id} className="editor-row">
                  {deleteId === exercise.id ? (
                    <div className="editor-row__delete">
                      <span>¿Eliminar {exercise.name}?</span>
                      <div>
                        <button
                          type="button"
                          className="text-button text-button--danger"
                          onClick={() => removeExercise(exercise)}
                        >
                          Eliminar
                        </button>
                        <button
                          type="button"
                          className="text-button"
                          onClick={() => setDeleteId(null)}
                        >
                          Cancelar
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="editor-row__order">
                        <button
                          type="button"
                          className="icon-button icon-button--small"
                          onClick={() =>
                            dispatch({
                              type: 'MOVE_EXERCISE',
                              weekId,
                              dayId,
                              exerciseId: exercise.id,
                              direction: -1,
                            })
                          }
                          disabled={index === 0}
                          aria-label={`Subir ${exercise.name}`}
                        >
                          <ArrowUp size={17} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          className="icon-button icon-button--small"
                          onClick={() =>
                            dispatch({
                              type: 'MOVE_EXERCISE',
                              weekId,
                              dayId,
                              exerciseId: exercise.id,
                              direction: 1,
                            })
                          }
                          disabled={index === day.exercises.length - 1}
                          aria-label={`Bajar ${exercise.name}`}
                        >
                          <ArrowDown size={17} aria-hidden="true" />
                        </button>
                      </div>

                      <button
                        type="button"
                        className="editor-row__main"
                        onClick={() => openForm(exercise)}
                      >
                        <span className="editor-row__name">{exercise.name}</span>
                        <span className="editor-row__meta">
                          {exercise.sets} × {exercise.reps} ·{' '}
                          {formatWeight(getEffectiveWeight(state, exercise))}
                          {exercise.bloque ? ` · ${exercise.bloque}` : ''}
                        </span>
                      </button>

                      <div className="editor-row__actions">
                        <button
                          type="button"
                          className="icon-button icon-button--small"
                          onClick={() => openForm(exercise)}
                          aria-label={`Editar ${exercise.name}`}
                        >
                          <Pencil size={17} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          className="icon-button icon-button--small icon-button--danger"
                          onClick={() => setDeleteId(exercise.id)}
                          aria-label={`Eliminar ${exercise.name}`}
                        >
                          <Trash2 size={17} aria-hidden="true" />
                        </button>
                      </div>
                    </>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="empty-copy">
              Este día está vacío. Agregá el primer ejercicio para poder entrenarlo.
            </p>
          )}

          <button type="button" className="btn btn--primary btn--block editor__done" onClick={handleClose}>
            Listo
          </button>
        </div>
      ) : (
        <form className="exercise-form" onSubmit={saveForm}>
          <button
            type="button"
            className="text-button exercise-form__back"
            onClick={closeForm}
          >
            <ChevronLeft size={18} aria-hidden="true" />
            Volver a la lista
          </button>

          <h3 className="exercise-form__title">
            {editingId ? 'Editar ejercicio' : 'Nuevo ejercicio'}
          </h3>

          <label className="field field--combo">
            <span className="field__label">Nombre</span>
            <input
              ref={nameRef}
              type="text"
              value={form.name}
              onChange={(event) => {
                setForm({ ...form, name: event.target.value })
                setSuggestionsOpen(true)
              }}
              onFocus={() => setSuggestionsOpen(true)}
              onBlur={() => {
                window.setTimeout(() => setSuggestionsOpen(false), 120)
              }}
              maxLength={80}
              placeholder="Ej. Press banca con barra"
              aria-invalid={Boolean(errors.name)}
              autoComplete="off"
              role="combobox"
              aria-expanded={suggestions.length > 0}
              aria-controls="exercise-suggestions"
            />
            {suggestions.length > 0 && (
              <ul
                className="exercise-suggestions"
                id="exercise-suggestions"
                role="listbox"
              >
                {suggestions.map((suggestion) => (
                  <li key={suggestion.name}>
                    <button
                      type="button"
                      className="exercise-suggestion"
                      role="option"
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => chooseSuggestion(suggestion)}
                    >
                      <span>{suggestion.name}</span>
                      {suggestion.group && <small>{suggestion.group}</small>}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {errors.name && <span className="field__error">{errors.name}</span>}
          </label>

          <div className="form-grid">
            <label className="field">
              <span className="field__label">Series</span>
              <input
                type="number"
                inputMode="numeric"
                min="1"
                max="20"
                value={form.sets}
                onChange={(event) => setForm({ ...form, sets: event.target.value })}
                aria-invalid={Boolean(errors.sets)}
              />
              {errors.sets && <span className="field__error">{errors.sets}</span>}
            </label>

            <label className="field">
              <span className="field__label">Repeticiones</span>
              <input
                type="text"
                value={form.reps}
                onChange={(event) => setForm({ ...form, reps: event.target.value })}
                maxLength={24}
                placeholder="10-12"
                aria-invalid={Boolean(errors.reps)}
              />
              {errors.reps && <span className="field__error">{errors.reps}</span>}
            </label>
          </div>

          <label className="field">
            <span className="field__label">Peso actual</span>
            <span className="field__control">
              <input
                type="text"
                inputMode="decimal"
                value={form.weight}
                onChange={(event) => setForm({ ...form, weight: event.target.value })}
                aria-invalid={Boolean(errors.weight)}
              />
              <span className="field__suffix">kg</span>
            </span>
            {showLastWeight && (
              <button
                type="button"
                className="weight-suggestion"
                onClick={() =>
                  setForm((current) => ({
                    ...current,
                    weight: String(lastKnownWeight).replace('.', ','),
                  }))
                }
              >
                <History size={14} aria-hidden="true" />
                Usar último: {formatWeight(lastKnownWeight)}
              </button>
            )}
            {errors.weight && <span className="field__error">{errors.weight}</span>}
            <span className="field__hint">0 = peso corporal. Se actualiza en todas las semanas.</span>
          </label>

          <label className="field">
            <span className="field__label">Nota técnica o de ajuste</span>
            <textarea
              value={form.note}
              onChange={(event) => setForm({ ...form, note: event.target.value })}
              maxLength={160}
              rows={3}
              placeholder="Ej. Asiento en nivel 3, pausa de 1 s abajo."
            />
          </label>

          <label className="field">
            <span className="field__label">Bloque o grupo (opcional)</span>
            <input
              type="text"
              value={form.bloque}
              onChange={(event) => setForm({ ...form, bloque: event.target.value })}
              maxLength={40}
              placeholder="Ej. Calentamiento, Pecho, Tríceps"
            />
            <span className="field__hint">
              Los ejercicios seguidos con el mismo bloque se agrupan con un separador.
            </span>
            <div className="bloque-picks">
              {BLOQUE_SUGGESTIONS.map((option) => (
                <button
                  key={option}
                  type="button"
                  className={`bloque-pick${
                    form.bloque === option ? ' is-selected' : ''
                  }`}
                  onClick={() => setForm({ ...form, bloque: option })}
                >
                  {option}
                </button>
              ))}
              <button
                type="button"
                className={`bloque-pick${form.bloque ? '' : ' is-selected'}`}
                onClick={() => setForm({ ...form, bloque: '' })}
              >
                Sin bloque
              </button>
            </div>
          </label>

          <div className="dialog-actions">
            <button type="button" className="btn btn--ghost" onClick={closeForm}>
              Cancelar
            </button>
            <button type="submit" className="btn btn--primary">
              {editingId ? 'Guardar ejercicio' : 'Agregar ejercicio'}
            </button>
          </div>
        </form>
      )}
    </Sheet>
  )
}
