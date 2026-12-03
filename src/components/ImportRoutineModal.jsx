import { useEffect, useRef, useState } from 'react'
import {
  Check,
  Copy,
  ExternalLink,
  PenLine,
  Sparkles,
  Upload,
  X,
} from 'lucide-react'
import ProgressPicker from './ProgressPicker.jsx'
import RecommendedBadge from './RecommendedBadge.jsx'
import { normalizeImportedRoutine } from './RoutineImporter.jsx'
import { readFileAsText } from '../lib/backup.js'
import { autofillRoutineWeights } from '../lib/exerciseWeights.js'
import { parseBackupText } from '../lib/schema.js'
import { useStore } from '../state/store.jsx'

export function buildImportInstructions() {
  return `Actuá como entrenador y asistente de CARGA. Devolveme ÚNICAMENTE un bloque de datos limpio, sin explicaciones antes ni después.

El bloque debe tener esta forma exacta:
{
  "days": [
    {
      "name": "Nombre del día",
      "exercises": [
        {
          "bloque": "Grupo muscular o momento (ej. Calentamiento, Pecho)",
          "name": "Nombre del ejercicio",
          "series": 3,
          "reps": "10",
          "peso": 0,
          "nota": ""
        }
      ]
    }
  ]
}

Reglas:
- "series" es un número entero.
- "reps" es texto entre comillas, por ejemplo "10", "8/8" o "30s".
- "peso" es un número en kg; usá 0 si no hay peso o es peso corporal.
- "nota" es opcional y corta.
- Mantené todos los ejercicios y el orden original, incluidos los de cardio si aparecen.
- No agregues números ni texto fuera del bloque.

Si el usuario adjuntó una imagen, foto de una rutina en papel, PDF o pegó texto con ejercicios, leelos y convertilos exactamente al formato de CARGA respetando todos los días, ejercicios, series y repeticiones.
Si no adjuntó ni pegó nada, hacele primero 3 preguntas cortas (días por semana, objetivo y lugar de entrenamiento) y luego generá la rutina completa en el bloque de datos limpio.`
}

function extractRoutineData(rawText) {
  const text = String(rawText ?? '').trim()
  if (!text) throw new Error('empty')

  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i)
  const candidate = fenced ? fenced[1].trim() : text
  const start = candidate.indexOf('{')
  const end = candidate.lastIndexOf('}')

  if (start >= 0 && end > start) {
    return JSON.parse(candidate.slice(start, end + 1))
  }

  const arrayStart = candidate.indexOf('[')
  const arrayEnd = candidate.lastIndexOf(']')
  if (arrayStart >= 0 && arrayEnd > arrayStart) {
    return JSON.parse(candidate.slice(arrayStart, arrayEnd + 1))
  }

  throw new Error('unreadable')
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

export default function ImportRoutineModal({
  open = true,
  onClose,
  onConfirm,
  onCreateManual,
}) {
  const { state } = useStore()
  const [rawText, setRawText] = useState('')
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState('')
  const [parsedDays, setParsedDays] = useState(null)
  const [startWeek, setStartWeek] = useState(0)
  const [startDay, setStartDay] = useState(0)
  const fileRef = useRef(null)
  const copiedTimer = useRef(null)
  const resultRef = useRef(null)
  const errorRef = useRef(null)
  const instructions = buildImportInstructions()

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
    setRawText('')
    setCopied(false)
    setError('')
    setParsedDays(null)
    setStartWeek(0)
    setStartDay(0)
  }, [open])

  useEffect(
    () => () => {
      window.clearTimeout(copiedTimer.current)
    },
    [],
  )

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
    try {
      await navigator.clipboard.writeText(instructions)
      setCopied(true)
      window.clearTimeout(copiedTimer.current)
      copiedTimer.current = window.setTimeout(() => setCopied(false), 3500)
      setError('')
    } catch {
      setError(
        'No pudimos copiar automáticamente. Abrí “Ver instrucciones” y copialas a mano.',
      )
    }
  }

  function reviewRoutine() {
    setError('')
    try {
      const days = normalizeImportedRoutine(extractRoutineData(rawText))
      setParsedDays(days)
    } catch {
      setParsedDays(null)
      setError(
        'No pudimos leer esa respuesta. Asegurate de copiar el mensaje completo que te dio la IA e intentá de nuevo.',
      )
    }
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

  function confirmRoutine() {
    if (!parsedDays) return
    const { days, filled } = autofillRoutineWeights(parsedDays, state)
    onConfirm?.(days, {
      weekIndex: startWeek,
      dayIndex: Math.min(startDay, parsedDays.length - 1),
      autoFilledWeights: filled,
    })
  }

  const totalExercises =
    parsedDays?.reduce((sum, day) => sum + day.exercises.length, 0) ?? 0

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
            <h2 id="import-modal-title">Cargá tu rutina en 3 pasos</h2>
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
          <section className="import-step" aria-labelledby="import-step-1">
            <div className="import-step__head">
              <span className="import-step__number">01</span>
              <h3 id="import-step-1">Copiá las instrucciones</h3>
            </div>
            <p className="import-step__copy">
              Tocá el botón para copiar las instrucciones que entiende CARGA.
            </p>
            <button
              type="button"
              className={`btn btn--block ${
                copied ? 'btn--import-copied' : 'btn--import-dark'
              }`}
              onClick={copyInstructions}
            >
              {copied ? (
                <Check size={18} aria-hidden="true" />
              ) : (
                <Copy size={18} aria-hidden="true" />
              )}
              {copied ? '¡Instrucciones copiadas!' : 'Copiar instrucciones'}
            </button>

            <details className="import-instructions">
              <summary>Ver instrucciones</summary>
              <pre>{instructions}</pre>
            </details>
          </section>

          <section className="import-step" aria-labelledby="import-step-2">
            <div className="import-step__head">
              <span className="import-step__number">02</span>
              <h3 id="import-step-2">Abrí ChatGPT o Gemini</h3>
            </div>
            <p className="import-step__copy">
              Pegá las instrucciones en ChatGPT o Gemini y elegí cómo seguir:
            </p>
            <ul className="import-step__cases">
              <li>
                <strong>Si ya tenés rutina:</strong> subí una foto de la hoja del
                gimnasio, adjuntá el PDF o pegá el texto debajo de las
                instrucciones.
              </li>
              <li>
                <strong>Si empezás de cero:</strong> mandá solo las instrucciones
                y la IA te va a hacer 3 preguntas para armártela.
              </li>
            </ul>
            <p className="import-step__copy">
              Después copiá toda la respuesta que te dé.
            </p>
            <div className="import-links">
              <a
                className="btn btn--ghost"
                href="https://chatgpt.com"
                target="_blank"
                rel="noreferrer"
              >
                ChatGPT
                <ExternalLink size={16} aria-hidden="true" />
              </a>
              <a
                className="btn btn--ghost"
                href="https://gemini.google.com"
                target="_blank"
                rel="noreferrer"
              >
                Gemini
                <ExternalLink size={16} aria-hidden="true" />
              </a>
            </div>
          </section>

          <section className="import-step" aria-labelledby="import-step-3">
            <div className="import-step__head">
              <span className="import-step__number">03</span>
              <h3 id="import-step-3">Pegá acá la respuesta</h3>
            </div>
            <textarea
              className="import-response"
              value={rawText}
              onChange={(event) => {
                setRawText(event.target.value)
                setParsedDays(null)
                setError('')
              }}
              rows={8}
              placeholder="Pegá acá todo el mensaje que te respondió la IA..."
              spellCheck="false"
            />
            <button
              type="button"
              className="btn btn--yellow btn--block"
              onClick={reviewRoutine}
              disabled={!rawText.trim()}
            >
              <Sparkles size={18} aria-hidden="true" />
              Revisar rutina
            </button>
          </section>

          <section className="import-manual" aria-label="Crear rutina manualmente">
            <button
              type="button"
              className="btn btn--ghost btn--block"
              onClick={() => onCreateManual?.()}
            >
              <PenLine size={18} aria-hidden="true" />
              Crear tu propia rutina manualmente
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
          </section>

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
