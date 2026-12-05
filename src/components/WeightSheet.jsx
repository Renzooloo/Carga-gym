import {
  forwardRef,
  memo,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react'
import { Minus, Plus, Keyboard } from 'lucide-react'
import Sheet from './Sheet.jsx'
import { clamp, parseWeightInput, roundTo, roundToHalf } from '../lib/utils.js'
import { formatEditableWeight, formatNumber } from '../lib/format.js'

const ROW_HEIGHT = 44
const VISIBLE_ROWS = 5
const PADDING = (ROW_HEIGHT * (VISIBLE_ROWS - 1)) / 2
const VALUES = Array.from({ length: 1001 }, (_, index) => index / 2)

function valueToIndex(value) {
  return Math.round(clamp(Number(value) || 0, 0, 500) * 2)
}

// Los pesos en 0 se muestran vacíos para poder escribir el número directo.
function editableWeightText(value) {
  const numeric = Number(value)
  return Number.isFinite(numeric) && numeric !== 0
    ? formatEditableWeight(numeric)
    : ''
}

const WeightWheel = memo(
  forwardRef(function WeightWheel({ initialValue, onSettle }, ref) {
    const scrollerRef = useRef(null)
    const settleTimer = useRef(null)
    const ready = useRef(false)
    const onSettleRef = useRef(onSettle)
    onSettleRef.current = onSettle
    const initialIndex = useMemo(() => valueToIndex(initialValue), [initialValue])

    const scheduleSettle = useCallback(() => {
      if (!ready.current) return
      window.clearTimeout(settleTimer.current)
      settleTimer.current = window.setTimeout(() => {
        const scroller = scrollerRef.current
        if (!scroller) return
        const index = Math.round(scroller.scrollTop / ROW_HEIGHT)
        onSettleRef.current?.(index / 2)
      }, 110)
    }, [])

    useImperativeHandle(
      ref,
      () => ({
        scrollToValue(value, behavior = 'smooth') {
          const scroller = scrollerRef.current
          if (!scroller) return
          scroller.scrollTo({
            top: valueToIndex(value) * ROW_HEIGHT,
            behavior,
          })
        },
      }),
      [],
    )

    useEffect(() => {
      const scroller = scrollerRef.current
      if (!scroller) return undefined

      const frame = window.requestAnimationFrame(() => {
        scroller.scrollTop = initialIndex * ROW_HEIGHT
        ready.current = true
      })

      return () => {
        window.cancelAnimationFrame(frame)
        window.clearTimeout(settleTimer.current)
      }
    }, [initialIndex])

    useEffect(() => {
      const scroller = scrollerRef.current
      if (!scroller) return undefined

      const onScroll = () => scheduleSettle()
      scroller.addEventListener('scroll', onScroll, { passive: true })
      scroller.addEventListener('scrollend', onScroll, { passive: true })

      return () => {
        scroller.removeEventListener('scroll', onScroll)
        scroller.removeEventListener('scrollend', onScroll)
      }
    }, [scheduleSettle])

    return (
      <div
        className="weight-wheel"
        style={{ '--wheel-row': `${ROW_HEIGHT}px`, '--wheel-padding': `${PADDING}px` }}
      >
        <div className="weight-wheel__band" aria-hidden="true" />
        <div className="weight-wheel__scroller" ref={scrollerRef} aria-hidden="true">
          {VALUES.map((value) => (
            <div className="weight-wheel__item" key={value}>
              {value === 0 ? '—' : formatNumber(value)}
            </div>
          ))}
        </div>
      </div>
    )
  }),
)

export default function WeightSheet({ exercise, value, onSave, onClose }) {
  const [draft, setDraft] = useState(() => roundTo(clamp(Number(value) || 0, 0, 500), 2))
  const [showExact, setShowExact] = useState(false)
  const [exactValue, setExactValue] = useState(() => editableWeightText(value))
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const wheelRef = useRef(null)
  const savedTimer = useRef(null)
  const initialValue = useRef(Number(value) || 0)

  useEffect(
    () => () => {
      window.clearTimeout(savedTimer.current)
    },
    [],
  )

  const flashSaved = useCallback(() => {
    setSaved(true)
    window.clearTimeout(savedTimer.current)
    savedTimer.current = window.setTimeout(() => setSaved(false), 1400)
  }, [])

  const commit = useCallback(
    (next, { scroll = true } = {}) => {
      const safe = roundTo(clamp(Number(next) || 0, 0, 500), 2)
      setDraft(safe)
      if (safe !== draft) {
        onSave?.(safe)
        flashSaved()
      }
      if (scroll) wheelRef.current?.scrollToValue(safe)
      return safe
    },
    [draft, flashSaved, onSave],
  )

  const step = (delta) => {
    const next = roundToHalf(roundToHalf(draft) + delta)
    commit(next)
  }

  const openExact = () => {
    setExactValue(editableWeightText(draft))
    setError('')
    setShowExact(true)
  }

  const applyExact = (event) => {
    event.preventDefault()
    const isEmpty = exactValue.trim() === ''
    const parsed = isEmpty ? 0 : parseWeightInput(exactValue)
    if (parsed === null || parsed < 0 || parsed > 500) {
      setError('Ingresá un peso entre 0 y 500 kg.')
      return
    }
    const safe = commit(parsed)
    setExactValue(editableWeightText(safe))
    setError('')
    setShowExact(false)
  }

  return (
    <Sheet
      open
      onClose={onClose}
      title="Peso"
      subtitle={exercise?.name}
      size="auto"
      tone="light"
      className="weight-sheet"
    >
      <div className="weight-editor">
        <div className="weight-editor__readout" aria-live="polite">
          <strong>{formatNumber(draft)}</strong>
          <span>kg</span>
        </div>
        <p className="weight-editor__help">
          Girá la rueda en pasos de 0,5 kg o escribí el número exacto.
        </p>

        <WeightWheel
          ref={wheelRef}
          initialValue={initialValue.current}
          onSettle={(next) => {
            if (next !== draft) commit(next, { scroll: false })
          }}
        />

        <div className="weight-editor__fine">
          <button
            type="button"
            className="btn btn--ghost weight-editor__step"
            onClick={() => step(-0.5)}
            aria-label="Bajar medio kilo"
          >
            <Minus size={20} aria-hidden="true" />
            <span>0,5</span>
          </button>
          <button
            type="button"
            className="btn btn--ghost weight-editor__exact-toggle"
            onClick={openExact}
            aria-expanded={showExact}
          >
            <Keyboard size={18} aria-hidden="true" />
            Escribir
          </button>
          <button
            type="button"
            className="btn btn--ghost weight-editor__step"
            onClick={() => step(0.5)}
            aria-label="Subir medio kilo"
          >
            <Plus size={20} aria-hidden="true" />
            <span>0,5</span>
          </button>
        </div>

        {showExact && (
          <form className="weight-editor__form" onSubmit={applyExact}>
            <label className="field">
              <span className="field__label">Peso exacto en kilos</span>
              <span className="field__control">
                <input
                  type="text"
                  inputMode="decimal"
                  autoComplete="off"
                  enterKeyHint="done"
                  value={exactValue}
                  onChange={(event) => {
                    setExactValue(event.target.value)
                    setError('')
                  }}
                  placeholder="0"
                  aria-invalid={Boolean(error)}
                  autoFocus
                />
                <span className="field__suffix">kg</span>
              </span>
            </label>
            {error && <p className="field__error">{error}</p>}
            <button type="submit" className="btn btn--primary btn--block">
              Aplicar peso
            </button>
          </form>
        )}

        <div className="weight-editor__footer">
          <span className="weight-editor__saved" role="status" aria-live="polite">
            {saved ? 'Peso guardado' : 'Se guarda automáticamente'}
          </span>
          <button type="button" className="btn btn--primary btn--block" onClick={onClose}>
            Listo
          </button>
        </div>
      </div>
    </Sheet>
  )
}
