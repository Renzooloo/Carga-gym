import { useEffect } from 'react'

export default function CycleCompletedModal({
  prompt,
  onContinue,
  onNewRoutine,
  onLater,
}) {
  useEffect(() => {
    if (!prompt) return undefined
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previous
    }
  }, [prompt])

  if (!prompt) return null

  const week = Math.min(prompt.week + 1, prompt.totalWeeks)

  return (
    <div
      className="cycle-modal-backdrop"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) onLater?.()
      }}
    >
      <section
        className="cycle-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="cycle-modal-title"
      >
        <span className="cycle-modal__kicker">
          RUTINA COMPLETADA · SEMANA {week}/{prompt.totalWeeks}
        </span>
        <h2 id="cycle-modal-title">¡Felicidades, completaste la rutina!</h2>
        <p className="cycle-modal__copy">
          Completaste{' '}
          <strong>
            {prompt.sessions}{' '}
            {prompt.sessions === 1 ? 'entrenamiento' : 'entrenamientos'}
          </strong>{' '}
          en este ciclo. ¿Cómo querés seguir ahora?
        </p>

        <div className="cycle-modal__actions">
          <button
            type="button"
            className="btn btn--yellow btn--block"
            onClick={onContinue}
          >
            Continuar con la misma rutina
          </button>
          <button
            type="button"
            className="btn btn--outline-dark btn--block"
            onClick={onNewRoutine}
          >
            Empezar una rutina nueva
          </button>
          <button
            type="button"
            className="cycle-modal__later"
            onClick={onLater}
          >
            Decidir más tarde
          </button>
        </div>
      </section>
    </div>
  )
}
