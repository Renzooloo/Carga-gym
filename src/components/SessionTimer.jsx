import { useEffect, useState } from 'react'
import { formatClock, formatDuration } from '../lib/format.js'

export function useElapsed(startedAt) {
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const update = () => setNow(Date.now())
    update()
    const interval = window.setInterval(update, 1000)
    const onVisibility = () => update()

    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      window.clearInterval(interval)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [startedAt])

  return Math.max(0, now - startedAt)
}

export default function SessionTimer({ startedAt, className = '' }) {
  const elapsed = useElapsed(startedAt)

  return (
    <span
      className={`session-timer ${className}`.trim()}
      role="timer"
      aria-live="off"
      aria-label={`Tiempo transcurrido: ${formatDuration(elapsed)}`}
    >
      {formatClock(elapsed)}
    </span>
  )
}
