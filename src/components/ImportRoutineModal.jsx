import { useEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  Check,
  Copy,
  PenLine,
  Sparkles,
  Upload,
  X,
} from 'lucide-react'
import ProgressPicker from './ProgressPicker.jsx'
import RecommendedBadge from './RecommendedBadge.jsx'
import { normalizeImportedRoutine } from './RoutineImporter.jsx'
import { buildAiPrompt } from '../lib/aiPrompt.js'
import { readFileAsText } from '../lib/backup.js'
import { autofillRoutineWeights } from '../lib/exerciseWeights.js'
import { extractJsonPayload } from '../lib/routineJson.js'
import { parseBackupText } from '../lib/schema.js'
import { useStore } from '../state/store.jsx'

const COPY_COUNTDOWN_MS = 5000

export function buildImportInstructions(cardioMode = 'include') {
  return buildAiPrompt(cardioMode)
}

function routineFromBackup(backupState) {
  const week = backupState?.plan?.weeks?.[0]
  if (!week) throw new Error('unreadable')

  const days = week.days
    .filter((day) => day.title || day.exercises.length)
    .map((day) => ({
      name: day.title,
      exercises: day.exercises.map((exercise) => ({
        ...exercise,
        series: exercise.sets,
        peso: exercise.baseWeight,
        nota: exercise.note,
      })),
    }))

  if (!days.length) throw new Error('unreadable')
  return days
}

function copyTextFallback(value) {
  try {
    const field = document.createElement('textarea')
    field.value = value
    field.setAttribute('readonly', '')
    field.style.position = 'fixed'
    field.style.top = '-9999px'
    field.style.opacity = '0'
    document.body.appendChild(field)
    field.select()
    const copied = document.execCommand('copy')
    document.body.removeChild(field)
    return copied
  } catch {
    return false
  }
}

export default function ImportRoutineModal({
  open = true,
  onClose,
  onConfirm,
  onCreateManual,
}) {
  const { state } = useStore()
  const [screen, setScreen] = useState('copy')
  const [copyElapsed, setCopyElapsed] = useState(0)
  const [copyReady, setCopyReady] = useState(false)
  const [rawText, setRawText] = useState('')
  const [error, setError] = useState('')
  const [parsedDays, setParsedDays] = useState(null)
  const [routineSource, setRoutineSource] = useState('ai')
  const [cardioMode, setCardioMode] = useState('include')
  const [startWeek, setStartWeek] = useState(0)
  const [startDay, setStartDay] = useState(0)
  const fileRef = useRef(null)
  const textareaRef = useRef(null)
  const resultRef = useRef(null)
  const errorRef = useRef(null)
  const instructions = buildImportInstructions(cardioMode)

  useEffect(() => {
    if (!open) return undefined
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previous
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    setScreen('copy')
    setCopyElapsed(0)
    setCopyReady(false)
    setRawText('')
    setError('')
    setParsedDays(null)
    setRoutineSource('ai')
    setCardioMode('include')
    setStartWeek(0)
    setStartDay(0)
  }, [open])

  useEffect(() => {
    if (!open || screen !== 'copy') return undefined

    setCopyElapsed(0)
    setCopyReady(false)
    const startedAt = performance.now()
    let frame = 0

    function tick(now) {
      const next = Math.min(COPY_COUNTDOWN_MS, now - startedAt)
      setCopyElapsed(next)
      if (next >= COPY_COUNTDOWN_MS) {
        setCopyReady(true)
        return
      }
      frame = window.requestAnimationFrame(tick)
    }

    frame = window.requestAnimationFrame(tick)
    return () => window.cancelAnimationFrame(frame)
  }, [open, screen])

  useEffect(() => {
    if (!open || screen !== 'paste') return undefined
    const timer = window.setTimeout(() => {
      textareaRef.current?.focus()
    }, 120)
    return () => window.clearTimeout(timer)
  }, [open, screen])

  useEffect(() => {
    if (!parsedDays) return undefined
    const timer = window.setTimeout(() => {
      resultRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      })
    }, 90)
    return () => window.clearTimeout(timer)
  }, [parsedDays])

  useEffect(() => {
    if (!error) return undefined
    const timer = window.setTimeout(() => {
      errorRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      })
    }, 90)
    return () => window.clearTimeout(timer)
  }, [error])

  if (!open) return null

  async function copyInstructions() {
    if (!copyReady) return
    setError('')
    let copiedOk = false

    try {
      await navigator.clipboard.writeText(instructions)
      copiedOk = true
    } catch {
      copiedOk = copyTextFallback(instructions)
    }

    if (!copiedOk) {
      setError(
        'No pudimos copiar automáticamente. Intentá de nuevo o copiá la orden manualmente desde tu navegador.',
      )
      return
    }

    setParsedDays(null)
    setScreen('paste')
  }

  function useExistingJson() {
    setError('')
    setParsedDays(null)
    setScreen('paste')
  }

  function goBackToInstructions() {
    setError('')
    setParsedDays(null)
    setScreen('copy')
  }

  function changeCardioMode(nextMode) {
    if (nextMode === cardioMode) return
    setCardioMode(nextMode)
    setError('')
  }

  async function handleBackupFile(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setError('')

    try {
      const text = await readFileAsText(file)
      const parsed = parseBackupText(text)
      const days = routineFromBackup(parsed.state)
      setParsedDays(days)
      setRoutineSource('backup')
      setRawText('')
      setStartWeek(0)
      setStartDay(0)
    } catch {
      setParsedDays(null)
      setError(
        'No pudimos leer ese archivo. Verificá que sea un respaldo de CARGA e intentá de nuevo.',
      )
    }
  }

  function reviewRoutine() {
    setError('')

    try {
      const days = normalizeImportedRoutine(extractJsonPayload(rawText))
      setParsedDays(days)
      setRoutineSource('ai')
    } catch {
      setParsedDays(null)
      setError(
        'No pudimos leer esa respuesta. Asegurate de copiar el mensaje completo que te dio la IA e intentá de nuevo.',
      )
    }
  }

  function confirmRoutine() {
    if (!parsedDays) return
    const { days, filled } = autofillRoutineWeights(parsedDays, state)
    onConfirm?.(days, {
      weekIndex: startWeek,
      dayIndex: Math.min(startDay, parsedDays.length - 1),
      autoFilledWeights: filled,
      source: routineSource,
    })
  }

  const totalExercises =
    parsedDays?.reduce((sum, day) => sum + day.exercises.length, 0) ?? 0
  const copyProgress = Math.min(1, copyElapsed / COPY_COUNTDOWN_MS)
  const secondsLeft = Math.max(
    1,
    Math.ceil((COPY_COUNTDOWN_MS - copyElapsed) / 1000),
  )

  return (
    <div className="import-modal-backdrop" role="presentation">
      <section
        className="import-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="import-modal-title"
      >
        <header className="import-modal__head">
          <div>
            <div className="import-modal__eyebrow">
              <span className="import-modal__kicker">Nueva rutina</span>
              <RecommendedBadge />
            </div>
            <h2 id="import-modal-title">Importá tu rutina con IA</h2>
          </div>
          <button
            type="button"
            className="icon-button icon-button--dark"
            onClick={onClose}
            aria-label="Cerrar asistente"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </header>

        <div className="import-modal__body">
          {screen === 'copy' ? (
            <section
              className="import-screen import-screen--copy"
              aria-labelledby="import-copy-title"
            >
              <div className="import-screen__head">
                <span className="import-screen__kicker">Pantalla 1 de 2</span>
                <h3 id="import-copy-title">Prepará la orden para tu IA</h3>
                <p>
                  Leé estos 3 pasos antes de copiar. La IA devuelve el código
                  exacto que entiende CARGA.
                </p>
              </div>

              <ol className="import-guide">
                <li className="import-guide__item">
                  <span className="import-guide__number">01</span>
                  <div className="import-guide__text">
                    <strong>Copiá la orden</strong>
                    <p>
                      Tocá el botón de abajo para copiar las instrucciones para
                      la IA.
                    </p>
                  </div>
                </li>
                <li className="import-guide__item">
                  <span className="import-guide__number">02</span>
                  <div className="import-guide__text">
                    <strong>Pasásela a tu IA</strong>
                    <p>
                      Abrí ChatGPT, Gemini o cualquier IA y pegá esa orden junto
                      con tu rutina, escrita o en capturas de pantalla.
                    </p>
                  </div>
                </li>
                <li className="import-guide__item">
                  <span className="import-guide__number">03</span>
                  <div className="import-guide__text">
                    <strong>Volvé con el resultado</strong>
                    <p>
                      Copiá el código que te responda la IA y pegalo en el
                      siguiente paso.
                    </p>
                  </div>
                </li>
              </ol>

              <div
                className="importer__cardio"
                role="group"
                aria-label="Cardio en la rutina"
              >
                <span className="importer__cardio-label">
                  ¿Incluir cardio en la rutina?
                </span>
                <div className="segmented segmented--inline">
                  {[
                    { id: 'omit', label: 'No' },
                    { id: 'include', label: 'Sí' },
                  ].map((option) => (
                    <button
                      key={option.id}
                      type="button"
                      className={`segmented__option${
                        cardioMode === option.id ? ' is-active' : ''
                      }`}
                      onClick={() => changeCardioMode(option.id)}
                      aria-pressed={cardioMode === option.id}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                className={`btn btn--block import-copy-button${
                  copyReady ? ' btn--yellow' : ' is-counting'
                }`}
                onClick={copyInstructions}
                disabled={!copyReady}
              >
                <Copy size={18} aria-hidden="true" />
                <span
                  className="import-copy-button__label"
                  aria-live="polite"
                >
                  {copyReady
                    ? 'Copiar orden para IA'
                    : `Copiar orden para IA (${secondsLeft}s)`}
                </span>
                {!copyReady && (
                  <span
                    className="import-copy-button__progress"
                    aria-hidden="true"
                  >
                    <span style={{ transform: `scaleX(${copyProgress})` }} />
                  </span>
                )}
              </button>

              <button
                type="button"
                className="import-unlock-link"
                onClick={useExistingJson}
              >
                Ya tengo el código de la IA →
              </button>

              <div className="import-alternatives">
                <button
                  type="button"
                  className="import-file-link"
                  onClick={() => onCreateManual?.()}
                >
                  <PenLine size={15} aria-hidden="true" />
                  Crear rutina manualmente
                </button>
                <button
                  type="button"
                  className="import-file-link"
                  onClick={() => fileRef.current?.click()}
                >
                  <Upload size={15} aria-hidden="true" />
                  Subir archivo de respaldo (.json)
                </button>
                <input
                  ref={fileRef}
                  type="file"
                  accept=".json,application/json"
                  className="sr-only"
                  onChange={handleBackupFile}
                  tabIndex={-1}
                />
              </div>
            </section>
          ) : (
            <section
              className="import-screen import-screen--paste"
              aria-labelledby="import-paste-title"
            >
              <div className="import-status">
                <span className="import-status__ok">
                  <Check size={15} aria-hidden="true" />
                  Orden copiada
                </span>
                <button
                  type="button"
                  className="import-status__back"
                  onClick={goBackToInstructions}
                >
                  <ArrowLeft size={14} aria-hidden="true" />
                  Volver / Copiar de nuevo
                </button>
              </div>

              <h3 id="import-paste-title" className="sr-only">
                Pegá el resultado de la IA
              </h3>

              <textarea
                ref={textareaRef}
                className="import-response"
                value={rawText}
                onChange={(event) => {
                  setRawText(event.target.value)
                  setParsedDays(null)
                  setError('')
                }}
                rows={10}
                placeholder="Pegá acá todo el código que te respondió la IA..."
                spellCheck="false"
              />

              <button
                type="button"
                className="btn btn--yellow btn--block import-review-button"
                onClick={reviewRoutine}
                disabled={!rawText.trim()}
              >
                <Sparkles size={18} aria-hidden="true" />
                Revisar rutina
              </button>
            </section>
          )}

          {error && (
            <div className="inline-error" role="alert" ref={errorRef}>
              <p>{error}</p>
            </div>
          )}

          {parsedDays && (
            <section
              className="import-result"
              aria-live="polite"
              ref={resultRef}
            >
              <span className="import-result__kicker">Rutina revisada</span>
              <p>
                Listo: detectamos <strong>{parsedDays.length}</strong>{' '}
                {parsedDays.length === 1 ? 'día' : 'días'} y{' '}
                <strong>{totalExercises}</strong> ejercicios.
              </p>

              <ProgressPicker
                week={startWeek}
                day={Math.min(startDay, parsedDays.length - 1)}
                daysCount={parsedDays.length}
                onWeekChange={setStartWeek}
                onDayChange={setStartDay}
                title="¿Por qué semana y día vas?"
              />

              <button
                type="button"
                className="btn btn--sync btn--block import-result__confirm"
                onClick={confirmRoutine}
              >
                Confirmar y empezar
              </button>
            </section>
          )}
        </div>
      </section>
    </div>
  )
}
