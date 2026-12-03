import { useEffect, useState } from 'react'
import { Timer, X } from 'lucide-react'
import { formatClock } from '../lib/format.js'

export default function RestTimer({ restEndsAt, onSkip, onExtend }) {
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    if (!restEndsAt) return undefined
    const update = () => setNow(Date.now())
    update()
    const interval = window.setInterval(update, 1000)
    const onVisibility = () => update()

    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      window.clearInterval(interval)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [restEndsAt])

  if (!restEndsAt) return null

  const remaining = Math.max(0, Number(restEndsAt) - now)
  const done = remaining <= 0

  return (
    <div className={`rest-timer${done ? ' is-done' : ''}`} role="timer">
      <span className="rest-timer__label">
        <Timer size={15} aria-hidden="true" />
        {done ? 'Descanso listo' : 'Descanso'}
      </span>
      <strong className="rest-timer__clock">
        {done ? 'Listo' : formatClock(remaining)}
      </strong>
      <div className="rest-timer__actions">
        {!done && (
          <button
            type="button"
            className="rest-timer__button"
            onClick={() => onExtend?.()}
          >
            +30 s
          </button>
        )}
        <button
          type="button"
          className="rest-timer__button rest-timer__button--icon"
          onClick={() => onSkip?.()}
          aria-label={done ? 'Cerrar descanso' : 'Saltar descanso'}
        >
          <X size={15} aria-hidden="true" />
        </button>
      </div>
    </div>
  )
}
