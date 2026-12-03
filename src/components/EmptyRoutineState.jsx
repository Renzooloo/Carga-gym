import { ArchiveRestore, PenLine, Sparkles } from 'lucide-react'
import { useStore } from '../state/store.jsx'

export default function EmptyRoutineState({ onOpenImport, onCreateManual }) {
  const { state, dispatch } = useStore()
  const archived = state.archivedRoutine
  const isNewUser = state.history.length === 0 && !archived

  return (
    <section className="empty-routine" aria-labelledby="empty-routine-title">
      <span className="empty-routine__kicker">
        {isNewUser ? 'Primer paso' : 'Sin rutina activa'}
      </span>
      <h1 id="empty-routine-title">
        {isNewUser ? 'Empezá tu entrenamiento' : 'Prepará tu próxima rutina'}
      </h1>
      <p>
        Podés generar una rutina con inteligencia artificial, pegar una que te
        haya pasado tu profe o armarla ejercicio por ejercicio.
      </p>

      <div className="empty-routine__actions">
        <button
          type="button"
          className="btn btn--yellow btn--block btn--cta"
          onClick={() => onOpenImport?.()}
        >
          <Sparkles size={20} aria-hidden="true" />
          Armar o pegar rutina con IA
        </button>
        <button
          type="button"
          className="btn btn--ghost btn--block"
          onClick={() => onCreateManual?.()}
        >
          <PenLine size={19} aria-hidden="true" />
          Crear manualmente desde cero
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
    </section>
  )
}
