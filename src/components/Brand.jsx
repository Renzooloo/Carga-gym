import { useId } from 'react'

const GRIP_PATH =
  'M 17.2 14.4 A 23 23 0 0 1 46.8 14.4 L 39 18.5 L 25 18.5 Z'

export function PlateGlyph({ size = 24, className = '' }) {
  const maskId = `plate-grips-${useId().replace(/:/g, '')}`

  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
    >
      <mask
        id={maskId}
        maskUnits="userSpaceOnUse"
        x="0"
        y="0"
        width="64"
        height="64"
        maskContentUnits="userSpaceOnUse"
      >
        <rect width="64" height="64" fill="white" />
        <path d={GRIP_PATH} fill="black" />
        <path
          d={GRIP_PATH}
          fill="black"
          transform="translate(0 64) scale(1 -1)"
        />
        <circle cx="32" cy="32" r="3.6" fill="black" />
      </mask>

      <circle
        cx="32"
        cy="32"
        r="30"
        fill="var(--logo-plate, #14342B)"
        mask={`url(#${maskId})`}
      />
      <circle
        cx="32"
        cy="32"
        r="28"
        stroke="var(--logo-stroke, #F5F2EB)"
        strokeWidth="1.8"
      />
      <path
        d={GRIP_PATH}
        stroke="var(--logo-stroke, #F5F2EB)"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path
        d={GRIP_PATH}
        stroke="var(--logo-stroke, #F5F2EB)"
        strokeWidth="1.5"
        strokeLinejoin="round"
        transform="translate(0 64) scale(1 -1)"
      />
      <circle
        cx="32"
        cy="32"
        r="8.4"
        stroke="var(--logo-mark, #F2C94C)"
        strokeWidth="2.8"
      />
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
