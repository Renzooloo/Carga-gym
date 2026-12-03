export default function RecommendedBadge({ tone = 'yellow', className = '' }) {
  return (
    <span
      className={`recommended-badge${
        tone === 'on-yellow' ? ' recommended-badge--on-yellow' : ''
      }${className ? ` ${className}` : ''}`}
    >
      RECOMENDADO
    </span>
  )
}
