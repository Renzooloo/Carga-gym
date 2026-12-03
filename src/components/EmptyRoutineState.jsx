import { useRef } from 'react'
import { ArchiveRestore, PenLine, Sparkles, Upload } from 'lucide-react'
import { readFileAsText } from '../lib/backup.js'
import { parseBackupText } from '../lib/schema.js'
import { useStore } from '../state/store.jsx'
import RecommendedBadge from './RecommendedBadge.jsx'
import { useToast } from './Toast.jsx'

export default function EmptyRoutineState({ onOpenImport, onCreateManual }) {
  const { state, dispatch } = useStore()
  const { toast } = useToast()
  const fileRef = useRef(null)
  const archived = state.archivedRoutine
  const isNewUser =
    state.history.length === 0 &&
    !archived &&
    (state.routineHistory?.length ?? 0) === 0

  async function handleRestoreFile(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    try {
      const text = await readFileAsText(file)
      const parsed = parseBackupText(text)
      dispatch({ type: 'REPLACE_STATE', state: parsed.state })
      toast('Respaldo restaurado. Tu rutina y tu historial están de vuelta.')
    } catch (error) {
      toast(
        error instanceof Error
          ? error.message
          : 'No pudimos leer ese archivo. Verificá que sea un respaldo de CARGA.',
        { tone: 'error' },
      )
    }
  }

  return (
    <section
      className={`empty-routine${isNewUser ? ' empty-routine--start' : ''}`}
      aria-labelledby="empty-routine-title"
    >
      <span className="empty-routine__kicker">
        {isNewUser ? 'Primer paso' : 'Sin rutina activa'}
      </span>
      <h1 id="empty-routine-title">
        {isNewUser ? 'Empezá tu entrenamiento' : 'Prepará tu próxima rutina'}
      </h1>
      <p>
        {isNewUser
          ? 'Cargá tu rutina con inteligencia artificial o armala ejercicio por ejercicio para empezar a registrar tus pesos.'
          : 'Terminaste tu bloque. Mientras esperás la rutina nueva, podés revisar tus estadísticas en Resumen o cargar la próxima.'}
      </p>

      <div className="empty-routine__actions">
        <button
          type="button"
          className="btn btn--yellow btn--block btn--cta"
          onClick={() => onOpenImport?.()}
        >
          <Sparkles size={20} aria-hidden="true" />
          <span className="recommended-label">
            Armar o pegar rutina con IA
            <RecommendedBadge tone="on-yellow" />
          </span>
        </button>
        <button
          type="button"
          className="btn btn--ghost btn--block"
          onClick={() => onCreateManual?.()}
        >
          <PenLine size={19} aria-hidden="true" />
          Crear rutina manualmente
        </button>
      </div>

      {archived && (
        <button
          type="button"
          className="text-button empty-routine__restore"
          onClick={() => dispatch({ type: 'RESTORE_ARCHIVED_ROUTINE' })}
        >
          <ArchiveRestore size={16} aria-hidden="true" />
          ¿Tocaste sin querer? Restaurar la rutina anterior
        </button>
      )}

      {!archived && (
        <>
          <button
            type="button"
            className="text-button empty-routine__restore"
            onClick={() => fileRef.current?.click()}
          >
            <Upload size={15} aria-hidden="true" />
            ¿Tenés un archivo de respaldo? Restaurar copia
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".json,application/json"
            className="sr-only"
            onChange={handleRestoreFile}
            tabIndex={-1}
          />
        </>
      )}
    </section>
  )
}
