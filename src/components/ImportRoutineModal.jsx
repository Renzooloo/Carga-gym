import { useEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  Check,
  Copy,
  ExternalLink,
  PenLine,
  Sparkles,
  Upload,
  X,
} from 'lucide-react'
import RecommendedBadge from './RecommendedBadge.jsx'
import {
  getImportedRoutineWeeks,
  normalizeImportedRoutine,
} from './RoutineImporter.jsx'
import { buildAiPrompt } from '../lib/aiPrompt.js'
import { readFileAsText } from '../lib/backup.js'
import { autofillRoutineWeights } from '../lib/exerciseWeights.js'
import {
  extractJsonPayload,
  MAX_ROUTINE_TEXT_LENGTH,
} from '../lib/routineJson.js'
import { parseBackupText } from '../lib/schema.js'
import { useStore } from '../state/store.jsx'

const COPY_COUNTDOWN_MS = 5000

function ChatGptIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="16"
      height="16"
      fill="currentColor"
      aria-hidden="true"
      style={{ flexShrink: 0 }}
    >
      <path d="M22.2819 9.8211a5.9847 5.9847 0 0 0-.5157-4.9108 6.0462 6.0462 0 0 0-6.5098-2.9A6.0651 6.0651 0 0 0 4.9807 4.1818a5.9847 5.9847 0 0 0-3.9977 2.9 6.0462 6.0462 0 0 0 .7427 7.0966 5.98 5.98 0 0 0 .511 4.9107 6.051 6.051 0 0 0 6.5146 2.9001A5.9847 5.9847 0 0 0 13.2599 24a6.0557 6.0557 0 0 0 5.7718-4.2058 5.9894 5.9894 0 0 0 3.9977-2.9001 6.0557 6.0557 0 0 0-.7475-7.0729zm-9.022 12.6081a4.4755 4.4755 0 0 1-2.8764-1.0408l.1419-.0804 4.7783-2.7582a.7948.7948 0 0 0 .3927-.6813v-6.7369l2.02 1.1686a.071.071 0 0 1 .038.052v5.5826a4.504 4.504 0 0 1-4.4945 4.4944zm-9.6607-4.1254a4.4708 4.4708 0 0 1-.5346-3.0137l.142.0852 4.783 2.7582a.7712.7712 0 0 0 .7806 0l5.8428-3.3685v2.3324a.0804.0804 0 0 1-.0332.0615L9.74 19.9502a4.4992 4.4992 0 0 1-6.1408-1.6464zM2.3408 7.8956a4.485 4.485 0 0 1 2.3655-1.9728V11.6a.7664.7664 0 0 0 .3879.6765l5.8144 3.3543-2.0201 1.1685a.0757.0757 0 0 1-.071 0l-4.8303-2.7865A4.504 4.504 0 0 1 2.3408 7.872zm16.5963 3.8558L13.1038 8.364 15.1192 7.2a.0757.0757 0 0 1 .071 0l4.8303 2.7913a4.4944 4.4944 0 0 1-.6765 8.1042v-5.6772a.79.79 0 0 0-.407-.667zm2.0107-3.0231l-.142-.0852-4.7735-2.7818a.7759.7759 0 0 0-.7854 0L9.409 9.2297V6.8974a.0662.0662 0 0 1 .0284-.0615l4.8303-2.7866a4.4992 4.4992 0 0 1 6.6802 4.66zM8.3065 12.863l-2.02-1.1638a.0804.0804 0 0 1-.038-.0567V6.0742a4.4992 4.4992 0 0 1 7.3757-3.4537l-.142.0805L8.704 5.459a.7948.7948 0 0 0-.3927.6813zm1.0976-2.3654l2.602-1.4998 2.6069 1.4998v2.9994l-2.5974 1.4997-2.6067-1.4997Z" />
    </svg>
  )
}

function GeminiIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="16"
      height="16"
      fill="currentColor"
      aria-hidden="true"
      style={{ flexShrink: 0 }}
    >
      <path d="M12 24A14.304 14.304 0 0 0 0 12 14.304 14.304 0 0 0 12 0a14.305 14.305 0 0 0 12 12 14.305 14.305 0 0 0-12 12Z" />
    </svg>
  )
}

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
  const [startMode, setStartMode] = useState(null)
  const [weeksCount, setWeeksCount] = useState(4)
  const [startWeek, setStartWeek] = useState(null)
  const [selectedDay, setSelectedDay] = useState(null)
  const fileRef = useRef(null)
  const textareaRef = useRef(null)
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
    setStartMode(null)
    setWeeksCount(4)
    setStartWeek(null)
    setSelectedDay(null)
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

  async function copyAndOpenAi() {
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

    if (file.size > 2 * 1024 * 1024) {
      setParsedDays(null)
      setError('El archivo es demasiado grande. Subí un respaldo de CARGA de menos de 2 MB.')
      return
    }

    try {
      const text = await readFileAsText(file)
      const parsed = parseBackupText(text)
      const days = routineFromBackup(parsed.state)
      setParsedDays(days)
      setRoutineSource('backup')
      setRawText('')
      setStartMode(null)
      setWeeksCount(getImportedRoutineWeeks(parsed.state))
      setStartWeek(null)
      setSelectedDay(null)
      setScreen('preview')
    } catch {
      setParsedDays(null)
      setError(
        'No pudimos leer ese archivo. Verificá que sea un respaldo de CARGA e intentá de nuevo.',
      )
    }
  }

  function reviewRoutine() {
    setError('')

    if (rawText.length > MAX_ROUTINE_TEXT_LENGTH) {
      setParsedDays(null)
      setError(
        `El texto supera el máximo de ${MAX_ROUTINE_TEXT_LENGTH} caracteres. Pegá solo la respuesta de la IA.`,
      )
      return
    }

    try {
      const payload = extractJsonPayload(rawText)
      const days = normalizeImportedRoutine(payload)
      setParsedDays(days)
      setRoutineSource('ai')
      setStartMode(null)
      setWeeksCount(getImportedRoutineWeeks(payload))
      setStartWeek(null)
      setSelectedDay(null)
      setScreen('preview')
    } catch {
      setParsedDays(null)
      setError(
        'No pudimos leer esa respuesta. Asegurate de copiar el mensaje completo que te dio la IA e intentá de nuevo.',
      )
    }
  }

  const canConfirm =
    Boolean(parsedDays) &&
    (startMode === 'new' ||
      (startMode === 'started' &&
        startWeek !== null &&
        selectedDay !== null))

  function confirmRoutine() {
    if (!parsedDays || !canConfirm) return
    const { days, filled } = autofillRoutineWeights(parsedDays, state)
    onConfirm?.(days, {
      weekIndex: startMode === 'new' ? 0 : startWeek,
      dayIndex: startMode === 'new' ? 0 : selectedDay,
      autoFilledWeights: filled,
      source: routineSource,
    })
  }

  function backToPreview() {
    setError('')
    setScreen('preview')
  }

  function backToPaste() {
    setError('')
    setScreen('paste')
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
                <span className="import-screen__kicker">Pantalla 1 de 4</span>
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

              {copyReady && (
                <div className="import-ai-links">
                  <a
                    className="import-ai-link"
                    href="https://chatgpt.com"
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={copyAndOpenAi}
                  >
                    <ChatGptIcon />
                    Abrir ChatGPT
                    <ExternalLink size={15} aria-hidden="true" />
                  </a>
                  <a
                    className="import-ai-link"
                    href="https://gemini.google.com"
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={copyAndOpenAi}
                  >
                    <GeminiIcon />
                    Abrir Gemini
                    <ExternalLink size={15} aria-hidden="true" />
                  </a>
                </div>
              )}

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
          ) : screen === 'paste' ? (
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

              <div className="import-ai-links">
                <a
                  className="import-ai-link"
                  href="https://chatgpt.com"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <ChatGptIcon />
                  Abrir ChatGPT
                  <ExternalLink size={15} aria-hidden="true" />
                </a>
                <a
                  className="import-ai-link"
                  href="https://gemini.google.com"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <GeminiIcon />
                  Abrir Gemini
                  <ExternalLink size={15} aria-hidden="true" />
                </a>
              </div>

              <h3 id="import-paste-title" className="sr-only">
                Pegá el resultado de la IA
              </h3>

              <textarea
                ref={textareaRef}
                className="import-response"
                value={rawText}
                onChange={(event) => {
                  setRawText(
                    event.target.value.slice(0, MAX_ROUTINE_TEXT_LENGTH),
                  )
                  setParsedDays(null)
                  setError('')
                }}
                maxLength={MAX_ROUTINE_TEXT_LENGTH}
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
          ) : screen === 'preview' && parsedDays ? (
            <section
              className="import-screen import-screen--preview"
              aria-labelledby="import-preview-title"
            >
              <div className="import-status">
                <span className="import-status__ok">
                  <Check size={15} aria-hidden="true" />
                  Rutina revisada
                </span>
                <button
                  type="button"
                  className="import-status__back"
                  onClick={backToPaste}
                >
                  <ArrowLeft size={14} aria-hidden="true" />
                  Volver
                </button>
              </div>

              <div className="import-screen__head">
                <span className="import-screen__kicker">Pantalla 3 de 4</span>
                <h3 id="import-preview-title">Revisá la rutina importada</h3>
                <p>
                  Detectamos <strong>{parsedDays.length}</strong>{' '}
                  {parsedDays.length === 1 ? 'día' : 'días'} y{' '}
                  <strong>{totalExercises}</strong> ejercicios. Revisá que todo
                  esté en su lugar antes de seguir.
                </p>
              </div>

              <div className="importer-preview">
                {parsedDays.map((day, dayIndex) => {
                  const blocks = day.exercises.reduce((list, exercise) => {
                    const bloque = exercise.bloque || 'Sin bloque'
                    const previous = list[list.length - 1]
                    if (previous?.bloque === bloque) {
                      previous.exercises.push(exercise)
                    } else {
                      list.push({ bloque, exercises: [exercise] })
                    }
                    return list
                  }, [])

                  return (
                    <article
                      className="importer-preview__day"
                      key={`${day.name}-${dayIndex}`}
                    >
                      <header>
                        <span>Día {dayIndex + 1}</span>
                        <h4>{day.name}</h4>
                        <small>
                          {day.exercises.length} ejercicios · {blocks.length}{' '}
                          bloques
                        </small>
                      </header>

                      <div className="importer-preview__blocks">
                        {blocks.map((group, groupIndex) => (
                          <div key={`${group.bloque}-${groupIndex}`}>
                            <p className="importer-preview__block">
                              {group.bloque}
                            </p>
                            <ul>
                              {group.exercises.map(
                                (exercise, exerciseIndex) => (
                                  <li
                                    key={`${exercise.key}-${groupIndex}-${exerciseIndex}`}
                                  >
                                    <span>{exercise.name}</span>
                                    <strong>
                                      {exercise.series} × {exercise.reps}
                                      <small>
                                        {exercise.peso
                                          ? ` · ${exercise.peso} kg`
                                          : ''}
                                      </small>
                                    </strong>
                                  </li>
                                ),
                              )}
                            </ul>
                          </div>
                        ))}
                      </div>
                    </article>
                  )
                })}
              </div>

              <div className="import-start__actions">
                <button
                  type="button"
                  className="btn btn--ghost"
                  onClick={backToPaste}
                >
                  Volver
                </button>
                <button
                  type="button"
                  className="btn btn--yellow"
                  onClick={() => {
                    setError('')
                    setScreen('start')
                  }}
                >
                  Siguiente
                </button>
              </div>
            </section>
          ) : screen === 'start' && parsedDays ? (
            <section
              className="import-screen import-screen--start"
              aria-labelledby="import-start-title"
            >
              <div className="import-status">
                <span className="import-status__ok">
                  <Check size={15} aria-hidden="true" />
                  Rutina lista
                </span>
                <button
                  type="button"
                  className="import-status__back"
                  onClick={backToPreview}
                >
                  <ArrowLeft size={14} aria-hidden="true" />
                  Volver
                </button>
              </div>

              <div className="import-screen__head">
                <span className="import-screen__kicker">Pantalla 4 de 4</span>
                <h3 id="import-start-title">¿Es una rutina ya empezada?</h3>
                <p>
                  Elegí desde dónde arranca tu progreso. Podés empezar por el
                  Día 1 o marcar el día que te toca hoy.
                </p>
              </div>

              <div
                className="import-start"
                role="group"
                aria-label="Punto de partida de la rutina"
              >
                <button
                  type="button"
                  className={`import-start__option${
                    startMode === 'new' ? ' is-active' : ''
                  }`}
                  onClick={() => {
                    setStartMode('new')
                    setStartWeek(null)
                    setSelectedDay(null)
                  }}
                  aria-pressed={startMode === 'new'}
                >
                  <strong>No, empiezo de cero</strong>
                  <span>Importamos la rutina y arrancás por el Día 1.</span>
                </button>
                <button
                  type="button"
                  className={`import-start__option${
                    startMode === 'started' ? ' is-active' : ''
                  }`}
                  onClick={() => {
                    setStartMode('started')
                    setStartWeek(null)
                    setSelectedDay(null)
                  }}
                  aria-pressed={startMode === 'started'}
                >
                  <strong>Sí, ya la empecé</strong>
                  <span>Elegí cuál de los días importados te toca hoy.</span>
                </button>
              </div>

              {startMode === 'started' && (
                <>
                  <div className="import-start__block">
                    <span className="import-start__label">
                      ¿En qué semana vas?
                    </span>
                    <div
                      className="import-start__week-grid"
                      role="group"
                      aria-label="Elegí la semana actual"
                    >
                      {Array.from({ length: weeksCount }, (_, weekIndex) => (
                        <button
                          key={weekIndex}
                          type="button"
                          className={`import-start__week${
                            startWeek === weekIndex ? ' is-active' : ''
                          }`}
                          onClick={() => setStartWeek(weekIndex)}
                          aria-pressed={startWeek === weekIndex}
                          aria-label={`Semana ${weekIndex + 1}`}
                        >
                          {weekIndex + 1}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="import-start__block">
                    <span className="import-start__label">
                      ¿Qué día te toca hoy?
                    </span>
                    <div
                      className="import-start__day-grid"
                      role="group"
                      aria-label="Elegí el día actual de la rutina"
                    >
                      {parsedDays.map((day, dayIndex) => (
                        <button
                          key={`${day.name}-${dayIndex}`}
                          type="button"
                          className={`import-start__day${
                            selectedDay === dayIndex ? ' is-active' : ''
                          }`}
                          onClick={() => setSelectedDay(dayIndex)}
                          aria-pressed={selectedDay === dayIndex}
                        >
                          <small>Día {dayIndex + 1}</small>
                          <strong>{day.name}</strong>
                          <span>{day.exercises.length} ejercicios</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}

              <div className="import-start__actions">
                <button
                  type="button"
                  className="btn btn--ghost"
                  onClick={backToPreview}
                >
                  Volver
                </button>
                <button
                  type="button"
                  className="btn btn--yellow"
                  onClick={confirmRoutine}
                  disabled={!canConfirm}
                >
                  Confirmar e importar
                </button>
              </div>
            </section>
          ) : null}

          {error && (
            <div className="inline-error" role="alert" ref={errorRef}>
              <p>{error}</p>
            </div>
          )}
        </div>
      </section>
    </div>
  )
}
