import { useEffect, useState } from 'react'
import { StickyNote, Trash2 } from 'lucide-react'
import Sheet from './Sheet.jsx'

export default function ExerciseNoteSheet({
  open,
  exerciseName = '',
  note = '',
  onSave,
  onClose,
}) {
  const [value, setValue] = useState(note)

  useEffect(() => {
    if (open) setValue(note)
  }, [open, note])

  function submit(event) {
    event.preventDefault()
    onSave?.(value.trim())
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Nota del ejercicio"
      subtitle={exerciseName}
      tone="light"
      size="auto"
    >
      <form onSubmit={submit}>
        <label className="field">
          <span className="field__label">Configuración o recordatorio</span>
          <textarea
            value={value}
            onChange={(event) => setValue(event.target.value)}
            maxLength={500}
            rows={3}
            placeholder="Ej. Asiento en nivel 3, agarre cerrado, subir 2,5 kg."
          />
          <span className="field__hint">
            Se guarda para este ejercicio en todas las semanas.
          </span>
        </label>

        <div className="dialog-actions">
          {note && (
            <button
              type="button"
              className="btn btn--ghost btn--danger-text"
              onClick={() => onSave?.('')}
            >
              <Trash2 size={17} aria-hidden="true" />
              Borrar nota
            </button>
          )}
          <button type="button" className="btn btn--ghost" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" className="btn btn--primary">
            <StickyNote size={17} aria-hidden="true" />
            Guardar nota
          </button>
        </div>
      </form>
    </Sheet>
  )
}
