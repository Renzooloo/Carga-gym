export function PlateGlyph({ size = 24, className = '' }) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
    >
      <circle cx="16" cy="16" r="12.5" stroke="currentColor" strokeWidth="4" />
      <circle cx="16" cy="16" r="5.2" stroke="var(--yellow)" strokeWidth="2.2" />
      <circle cx="16" cy="4.5" r="1.4" fill="currentColor" />
      <circle cx="6.1" cy="21.8" r="1.4" fill="currentColor" />
      <circle cx="25.9" cy="21.8" r="1.4" fill="currentColor" />
    </svg>
  )
}

export default function Brand({ className = '' }) {
  return (
    <div className={`brand ${className}`.trim()}>
      <PlateGlyph size={26} className="brand__glyph" />
      <span className="brand__name">CARGA</span>
    </div>
  )
}
