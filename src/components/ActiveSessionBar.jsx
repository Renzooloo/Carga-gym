import { useEffect, useState } from 'react'
import { useElapsed } from './SessionTimer.jsx'
import { formatClock } from '../lib/format.js'

function useRestRemaining(restEndsAt) {
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    if (!restEndsAt || Number(restEndsAt) <= Date.now()) return undefined

    const update = () => setNow(Date.now())
    update()
    const interval = window.setInterval(() => {
      const current = Date.now()
      setNow(current)
      if (current >= Number(restEndsAt)) window.clearInterval(interval)
    }, 1000)
    const onVisibility = () => update()

    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      window.clearInterval(interval)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [restEndsAt])

  return restEndsAt ? Math.max(0, Number(restEndsAt) - now) : 0
}

export default function ActiveSessionBar({ session, onOpen }) {
  const elapsed = useElapsed(
    session?.workoutStartedAt ?? session?.startedAt ?? Date.now(),
  )
  const restRemaining = useRestRemaining(session?.restEndsAt)

  if (!session) return null

  const exercises = session.snapshot?.exercises ?? []
  const active =
    exercises.find((exercise) => exercise.id === session.activeId) ??
    exercises[0] ??
    null

  if (!active) return null

  const resting = restRemaining > 0
  const label = resting
    ? `DESCANSO · ${formatClock(restRemaining)}`
    : `${active.name} · ${active.sets} series`
  const elapsedLabel = formatClock(elapsed)

  return (
    <button
      type="button"
      className={`active-session-bar${resting ? ' is-resting' : ''}`}
      onClick={() => onOpen?.()}
      aria-label={`Volver al entrenamiento en curso. ${label}. ${elapsedLabel} transcurridos.`}
    >
      <span className="active-session-bar__dot" aria-hidden="true" />
      <span className="active-session-bar__label">{label}</span>
      <span className="active-session-bar__time">{elapsedLabel}</span>
      <span className="active-session-bar__arrow" aria-hidden="true">
        →
      </span>
    </button>
  )
}
