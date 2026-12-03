import { useEffect, useId, useState } from 'react'
import { ArrowRight } from 'lucide-react'

export const TOUR_STORAGE_KEY = 'carga_tour_completed'

const STEPS = [
  {
    title: 'Hoy',
    description:
      'Acá ves los ejercicios que te tocan hoy, anotás los kilos que levantás y marcás cada serie completada.',
  },
  {
    title: 'Resumen',
    description:
      'Seguí tu racha de entrenamiento, los días cumplidos del bloque y cómo vienen subiendo tus cargas.',
  },
  {
    title: 'Plan',
    description:
      'Revisá tu rutina completa por día, editá ejercicios o series, sumá notas y cargá rutinas nuevas cuando cambies de bloque.',
  },
  {
    title: 'Respaldo',
    description:
      'Tus datos se guardan en el celular para entrenar sin internet y se sincronizan en la nube con tu cuenta de Google.',
  },
]

export function hasCompletedTour() {
  try {
    return window.localStorage.getItem(TOUR_STORAGE_KEY) === '1'
  } catch {
    return false
  }
}

export function markTourCompleted() {
  try {
    window.localStorage.setItem(TOUR_STORAGE_KEY, '1')
  } catch {
    // Si el navegador no permite guardar, la guía puede volver a aparecer.
  }
}

export default function OnboardingTourModal({ open = true, onClose }) {
  const [step, setStep] = useState(0)
  const titleId = useId()
  const lastStep = step === STEPS.length - 1
  const current = STEPS[step]

  useEffect(() => {
    if (open) setStep(0)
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
      if (event.key === 'Escape') {
        markTourCompleted()
        onClose?.()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [open, onClose])

  if (!open) return null

  function finish() {
    markTourCompleted()
    onClose?.()
  }

  function next() {
    if (lastStep) {
      finish()
      return
    }
    setStep((value) => value + 1)
  }

  return (
    <div className="tour-backdrop" role="presentation">
      <section
        className="tour-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <span className="tour-modal__kicker">Paso {step + 1} de 4</span>

        <div className="tour-modal__bars" aria-hidden="true">
          {STEPS.map((_, index) => (
            <span
              key={index}
              className={`tour-modal__bar${index <= step ? ' is-active' : ''}`}
            />
          ))}
        </div>

        <div className="tour-modal__body" aria-live="polite">
          <h2 className="tour-modal__title" id={titleId}>
            {current.title}
          </h2>
          <p className="tour-modal__copy">{current.description}</p>
        </div>

        <div className="tour-modal__actions">
          <button
            type="button"
            className="btn btn--yellow btn--block"
            onClick={next}
          >
            {lastStep ? '¡Listo, a entrenar!' : 'Siguiente'}
            {!lastStep && <ArrowRight size={17} aria-hidden="true" />}
          </button>
          <button type="button" className="tour-modal__skip" onClick={finish}>
            Saltar guía
          </button>
        </div>
      </section>
    </div>
  )
}
