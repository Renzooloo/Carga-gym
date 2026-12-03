import { useEffect, useId } from 'react'

export default function CyclePendingWarningModal({
  open = false,
  onLoadNew,
  onKeepOld,
}) {
  const titleId = useId()

  useEffect(() => {
    if (!open) return undefined
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previous
    }
  }, [open])

  if (!open) return null

  return (
    <div className="cycle-warning-backdrop" role="presentation">
      <section
        className="cycle-warning"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <span className="cycle-warning__kicker">Ciclo completado</span>
        <h2 id={titleId}>Ya terminaste esta rutina</h2>
        <p className="cycle-warning__copy">
          Completaste las 4 semanas de este bloque. ¿Querés cargar la rutina
          nueva o seguir entrenando con la rutina anterior?
        </p>

        <div className="cycle-warning__actions">
          <button
            type="button"
            className="btn btn--yellow btn--block"
            onClick={onLoadNew}
          >
            Cargar rutina nueva
          </button>
          <button
            type="button"
            className="btn btn--outline-dark btn--block"
            onClick={onKeepOld}
          >
            Seguir con la rutina vieja
          </button>
        </div>
      </section>
    </div>
  )
}
