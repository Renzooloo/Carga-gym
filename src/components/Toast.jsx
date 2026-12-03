import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'

const ToastContext = createContext(null)

export function ToastProvider({ children }) {
  const [activeToast, setActiveToast] = useState(null)
  const timer = useRef(null)
  const counter = useRef(0)

  const clearTimer = useCallback(() => {
    if (timer.current) window.clearTimeout(timer.current)
    timer.current = null
  }, [])

  const dismiss = useCallback(() => {
    clearTimer()
    setActiveToast(null)
  }, [clearTimer])

  const toast = useCallback(
    (message, options = {}) => {
      const id = ++counter.current
      const tone = options.tone === 'error' ? 'error' : 'default'
      const duration = options.duration ?? 2000

      clearTimer()
      setActiveToast({ id, message, tone })
      timer.current = window.setTimeout(() => {
        setActiveToast((current) => (current?.id === id ? null : current))
        timer.current = null
      }, duration)
      return id
    },
    [clearTimer],
  )

  useEffect(() => clearTimer, [clearTimer])

  return (
    <ToastContext.Provider value={{ toast, dismiss }}>
      {children}
      <div className="toast-stack" role="status" aria-live="polite" aria-atomic="true">
        {activeToast && (
          <div key={activeToast.id} className={`toast toast--${activeToast.tone}`}>
            <span className="toast__message">{activeToast.message}</span>
            <button
              type="button"
              className="toast__close"
              onClick={dismiss}
              aria-label="Cerrar aviso"
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  const context = useContext(ToastContext)
  if (!context) throw new Error('useToast debe usarse dentro de ToastProvider.')
  return context
}
