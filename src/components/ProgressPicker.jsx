import { clamp } from '../lib/utils.js'

const WEEKS = [0, 1, 2, 3]

export default function ProgressPicker({
  week = 0,
  day = 0,
  daysCount = 1,
  onWeekChange,
  onDayChange,
  title = '¿Por qué semana y día vas?',
  hint = 'Podés cambiarlo más adelante desde Hoy.',
}) {
  const totalDays = Math.max(1, Math.round(Number(daysCount) || 1))
  const activeWeek = clamp(Math.round(Number(week) || 0), 0, WEEKS.length - 1)
  const activeDay = clamp(Math.round(Number(day) || 0), 0, totalDays - 1)

  return (
    <div className="progress-picker">
      <div className="progress-picker__head">
        <span className="progress-picker__title">{title}</span>
        {hint && <small>{hint}</small>}
      </div>

      <div className="progress-picker__row">
        <span className="progress-picker__label">Semana</span>
        <div className="progress-picker__options" role="group" aria-label="Semana actual">
          {WEEKS.map((index) => (
            <button
              key={index}
              type="button"
              className={`progress-picker__option${
                activeWeek === index ? ' is-active' : ''
              }`}
              onClick={() => onWeekChange?.(index)}
              aria-pressed={activeWeek === index}
            >
              {index + 1}
            </button>
          ))}
        </div>
      </div>

      <div className="progress-picker__row">
        <span className="progress-picker__label">Día</span>
        <div className="progress-picker__options" role="group" aria-label="Día actual">
          {Array.from({ length: totalDays }, (_, index) => (
            <button
              key={index}
              type="button"
              className={`progress-picker__option${
                activeDay === index ? ' is-active' : ''
              }`}
              onClick={() => onDayChange?.(index)}
              aria-pressed={activeDay === index}
            >
              {index + 1}
            </button>
          ))}
        </div>
      </div>

      {activeWeek > 0 && (
        <p className="progress-picker__adjust">
          Si arrancás en una semana avanzada, ajustamos el inicio de la rutina
          para que el aviso de 30 días coincida con tu progreso.
        </p>
      )}
    </div>
  )
}
