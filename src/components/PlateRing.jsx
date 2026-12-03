export default function PlateRing({
  completedDays = [],
  total = 3,
  className = '',
}) {
  const radius = 44
  const circumference = 2 * Math.PI * radius
  const segment = 1 / total
  const gap = 0.045
  const dash = Math.max(0, circumference * (segment - gap))
  const completed = new Set(completedDays)
  const count = Array.from(completed).filter(
    (day) => Number.isInteger(day) && day >= 0 && day < total,
  ).length

  return (
    <div
      className={`plate-ring ${className}`.trim()}
      role="img"
      aria-label={`${count} de ${total} días completados esta semana`}
    >
      <svg viewBox="0 0 120 120" className="plate-ring__svg" aria-hidden="true">
        <circle
          cx="60"
          cy="60"
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeOpacity="0.16"
          strokeWidth="10"
        />
        {Array.from({ length: total }, (_, index) => (
          <circle
            key={index}
            cx="60"
            cy="60"
            r={radius}
            fill="none"
            stroke={completed.has(index) ? 'var(--cobalt)' : 'transparent'}
            strokeWidth="10"
            strokeLinecap="butt"
            strokeDasharray={`${dash} ${circumference - dash}`}
            strokeDashoffset={-(index * circumference * segment)}
            transform="rotate(-90 60 60)"
          />
        ))}
        <circle
          cx="60"
          cy="60"
          r="5.5"
          fill="none"
          stroke="currentColor"
          strokeOpacity="0.28"
          strokeWidth="1.5"
        />
      </svg>
      <div className="plate-ring__label" aria-hidden="true">
        <strong>
          {count}
          <span> / {total}</span>
        </strong>
        <span>completados</span>
      </div>
    </div>
  )
}
