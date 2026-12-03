import { useEffect, useId, useRef, useState } from 'react'
import { Check, Pause, Play, Plus, Timer, X } from 'lucide-react'
import { collectUserCardio, searchCardio } from '../data/exercisesCatalog.js'
import { formatClock } from '../lib/format.js'

export function useCardioElapsed(session) {
  const [now, setNow] = useState(() => Date.now())
  const running = Number(session?.cardioStartedAt) > 0

  useEffect(() => {
    if (!running) return undefined
    const update = () => setNow(Date.now())
    update()
    const interval = window.setInterval(update, 1000)
    const onVisibility = () => update()

    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      window.clearInterval(interval)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [running, session?.cardioStartedAt])

  const accumulated = Math.max(0, Number(session?.cardioAccumulatedMs) || 0)
  if (!running) return accumulated

  return (
    accumulated +
    Math.max(0, now - Number(session.cardioStartedAt))
  )
}

export function CardioClock({ session, className = '' }) {
  const elapsed = useCardioElapsed(session)
  if (
    !session?.cardioEnabled ||
    Number(session?.cardioStartedAt) <= 0 ||
    elapsed <= 0
  ) {
    return null
  }

  return (
    <span className={`cardio-clock ${className}`.trim()}>
      <Timer size={13} aria-hidden="true" />
      {formatClock(elapsed)}
    </span>
  )
}

export default function CardioBar({
  session,
  dispatch,
  history = [],
  tone = 'light',
}) {
  const [suggestionsOpen, setSuggestionsOpen] = useState(false)
  const inputRef = useRef(null)
  const listId = useId()
  const elapsed = useCardioElapsed(session)
  const enabled = Boolean(session?.cardioEnabled)

  useEffect(() => {
    if (!enabled) setSuggestionsOpen(false)
  }, [enabled])

  if (!session) return null

  const running = Number(session.cardioStartedAt) > 0
  const done = Boolean(session.cardioDone)
  const type = session.cardioType ?? ''
  const suggestions = suggestionsOpen
    ? searchCardio(type, collectUserCardio({ history }))
    : []

  if (!enabled) {
    return (
      <button
        type="button"
        className={`cardio-add cardio-add--${tone}`}
        onClick={() => dispatch({ type: 'START_CARDIO' })}
      >
        <Plus size={15} aria-hidden="true" />
        Sumar cardio
      </button>
    )
  }

  function chooseSuggestion(suggestion) {
    dispatch({
      type: 'SET_SESSION_CARDIO',
      patch: { type: suggestion.name },
    })
    setSuggestionsOpen(false)
    inputRef.current?.focus()
  }

  return (
    <section
      className={`cardio-bar cardio-bar--${tone}${
        running ? ' is-running' : ''
      }${done ? ' is-done' : ''}`}
      aria-label="Cardio de la sesión"
    >
      <div className="cardio-bar__head">
        <span className="cardio-bar__clock">{formatClock(elapsed)}</span>
        <span className="cardio-bar__state">
          {running
            ? 'Cardio en curso'
            : done
              ? 'Cardio finalizado'
              : elapsed > 0
                ? 'En pausa'
                : 'Sin iniciar'}
        </span>
        <button
          type="button"
          className="cardio-bar__remove"
          onClick={() => dispatch({ type: 'CANCEL_CARDIO' })}
          aria-label="Quitar cardio de la sesión"
          title="Quitar cardio"
        >
          <X size={15} aria-hidden="true" />
        </button>
      </div>

      <div className="cardio-bar__field">
        <input
          ref={inputRef}
          type="text"
          value={type}
          onChange={(event) => {
            dispatch({
              type: 'SET_SESSION_CARDIO',
              patch: { type: event.target.value },
            })
            setSuggestionsOpen(true)
          }}
          onFocus={() => setSuggestionsOpen(true)}
          onBlur={() => {
            window.setTimeout(() => setSuggestionsOpen(false), 120)
          }}
          maxLength={40}
          placeholder="Tipo de cardio"
          autoComplete="off"
          role="combobox"
          aria-expanded={suggestions.length > 0}
          aria-controls={listId}
          aria-label="Tipo de cardio"
        />
        {suggestions.length > 0 && (
          <ul
            className={`exercise-suggestions cardio-suggestions cardio-suggestions--${tone}`}
            id={listId}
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
                  <small>Cardio</small>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="cardio-bar__actions">
        {running && (
          <button
            type="button"
            className="cardio-bar__button"
            onClick={() => dispatch({ type: 'PAUSE_CARDIO' })}
          >
            <Pause size={14} aria-hidden="true" />
            Pausar
          </button>
        )}
        {!running && !done && (
          <button
            type="button"
            className="cardio-bar__button cardio-bar__button--start"
            onClick={() => dispatch({ type: 'RESUME_CARDIO' })}
          >
            <Play size={14} aria-hidden="true" />
            {elapsed > 0 ? 'Reanudar' : 'Iniciar'}
          </button>
        )}
        {!done ? (
          <button
            type="button"
            className="cardio-bar__button cardio-bar__button--finish"
            onClick={() => dispatch({ type: 'FINISH_CARDIO' })}
            disabled={elapsed <= 0}
          >
            <Check size={14} aria-hidden="true" />
            Finalizar cardio
          </button>
        ) : (
          <span className="cardio-bar__done">
            <Check size={14} aria-hidden="true" />
            Guardado
          </span>
        )}
      </div>
    </section>
  )
}
