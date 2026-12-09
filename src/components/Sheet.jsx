import { useEffect, useId, useRef } from 'react'
import { X } from 'lucide-react'

export default function Sheet({
  open,
  onClose,
  title,
  subtitle,
  children,
  size = 'auto',
  tone = 'light',
  className = '',
}) {
  const dialogRef = useRef(null)
  const titleId = useId()

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return

    if (open && !dialog.open) {
      try {
        dialog.showModal()
      } catch {
        dialog.show()
      }
    }

    if (!open && dialog.open) dialog.close()
  }, [open])

  useEffect(() => {
    if (!open) return undefined
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previous
    }
  }, [open])

  function handleBackdrop(event) {
    if (event.target === dialogRef.current) onClose?.()
  }

  return (
    <dialog
      ref={dialogRef}
      className={`sheet sheet--${size} sheet--${tone} theme-carbon ${className}`.trim()}
      aria-labelledby={title ? titleId : undefined}
      onCancel={(event) => {
        event.preventDefault()
        onClose?.()
      }}
      onClick={handleBackdrop}
    >
      <div className="sheet__panel">
        {(title || onClose) && (
          <header className="sheet__header">
            <div className="sheet__heading">
              {title && (
                <h2 className="sheet__title" id={titleId}>
                  {title}
                </h2>
              )}
              {subtitle && <p className="sheet__subtitle">{subtitle}</p>}
            </div>
            <button
              type="button"
              className="icon-button"
              onClick={onClose}
              aria-label="Cerrar"
            >
              <X size={22} aria-hidden="true" />
            </button>
          </header>
        )}
        <div className="sheet__body">{children}</div>
      </div>
    </dialog>
  )
}
