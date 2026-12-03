import { useState } from 'react'

export default function ExerciseNoteInline({
  note,
  tone = 'dark',
  className = '',
}) {
  const [expanded, setExpanded] = useState(false)
  const text = String(note ?? '').trim()

  if (!text) return null

  const expandable = text.length > 76
  const classes = [
    'exercise-note-inline',
    `exercise-note-inline--${tone}`,
    expandable ? 'is-expandable' : '',
    expanded ? 'is-expanded' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ')

  if (!expandable) {
    return (
      <p className={classes}>
        <span>{text}</span>
      </p>
    )
  }

  return (
    <button
      type="button"
      className={classes}
      onClick={() => setExpanded((value) => !value)}
      aria-expanded={expanded}
      title={expanded ? 'Tocar para achicar la nota' : text}
    >
      <span>{text}</span>
    </button>
  )
}
