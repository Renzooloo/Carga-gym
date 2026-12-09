import { useState } from 'react'
import {
  ArrowLeft,
  Check,
  CircleAlert,
  Clipboard,
  ClipboardCheck,
  Copy,
  ListChecks,
  Sparkles,
} from 'lucide-react'
import { CARDIO_RULES, buildAiPrompt } from '../lib/aiPrompt.js'
import {
  extractJsonPayload,
  MAX_ROUTINE_TEXT_LENGTH,
} from '../lib/routineJson.js'
import { MAX_DAYS } from '../lib/schema.js'
import { slugify } from '../lib/utils.js'

export { CARDIO_RULES, buildAiPrompt }
export const AI_PROMPT = buildAiPrompt('include')

function extractJson(rawText) {
  try {
    return extractJsonPayload(rawText)
  } catch (error) {
    throw new Error(
      error instanceof Error
        ? error.message
        : 'No encontramos un JSON válido. Copiá la respuesta completa de la IA.',
    )
  }
}

function parseSeries(value) {
  const direct = Number(value)
  if (Number.isFinite(direct) && direct >= 1) return Math.round(direct)

  const match = String(value ?? '').match(/\d+/)
  if (!match) return 0
  const parsed = Number(match[0])
  return Number.isFinite(parsed) && parsed >= 1 ? parsed : 0
}

function parseWeight(value) {
  const source = String(value ?? '').replace(',', '.')
  const direct = Number(source)
  if (Number.isFinite(direct) && direct >= 0) return direct

  const match = source.match(/\d+(?:\.\d+)?/)
  if (!match) return 0
  const parsed = Number(match[0])
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0
}

const MAX_EXERCISES_PER_DAY = 60
const DEFAULT_ROUTINE_WEEKS = 4
const MAX_ROUTINE_WEEKS = 4

export function getImportedRoutineWeeks(payload) {
  const candidates = [
    payload?.weeks,
    payload?.plan?.weeks,
    payload?.routine?.weeks,
    payload?.rutina?.weeks,
    payload?.totalWeeks,
    payload?.total_weeks,
    payload?.weeksCount,
    payload?.weeks_count,
  ]

  for (const candidate of candidates) {
    const weeks = Array.isArray(candidate) ? candidate.length : Number(candidate)
    if (Number.isInteger(weeks) && weeks > 0) {
      return Math.min(MAX_ROUTINE_WEEKS, weeks)
    }
  }

  return DEFAULT_ROUTINE_WEEKS
}

export function normalizeImportedRoutine(payload) {
  const rawDays = Array.isArray(payload?.days)
    ? payload.days
    : Array.isArray(payload?.routine?.days)
      ? payload.routine.days
      : Array.isArray(payload?.rutina?.days)
        ? payload.rutina.days
        : Array.isArray(payload)
          ? payload
          : null

  if (!rawDays || !rawDays.length) {
    throw new Error(
      'El JSON no tiene días. Debe incluir un arreglo "days" con al menos un día.',
    )
  }

  if (rawDays.length > MAX_DAYS) {
    throw new Error(
      `CARGA admite hasta ${MAX_DAYS} días por semana y el JSON trae ${rawDays.length}. Uní los días o dividí la rutina.`,
    )
  }

  return rawDays.map((rawDay, dayIndex) => {
    const name = String(
      rawDay?.name ?? rawDay?.title ?? rawDay?.dia ?? '',
    )
      .trim()
      .slice(0, 60)
    if (!name) {
      throw new Error(`El día ${dayIndex + 1} no tiene nombre. Agregá "name".`)
    }

    const rawExercises =
      Array.isArray(rawDay?.exercises) && rawDay.exercises.length
        ? rawDay.exercises
        : rawDay?.ejercicios
    if (!Array.isArray(rawExercises) || !rawExercises.length) {
      throw new Error(`El día "${name}" no tiene ejercicios cargados.`)
    }

    const exercises = rawExercises
      .slice(0, MAX_EXERCISES_PER_DAY)
      .map((rawExercise, exerciseIndex) => {
        const exerciseName = String(
          rawExercise?.name ??
            rawExercise?.nombre ??
            rawExercise?.ejercicio ??
            '',
        )
          .trim()
          .slice(0, 80)
        const position = `Día "${name}", ejercicio ${exerciseIndex + 1}`

        if (!exerciseName) {
          throw new Error(`${position}: falta el campo "name".`)
        }

        let rawSeries =
          rawExercise?.series ?? rawExercise?.sets ?? rawExercise?.serie
        let reps = String(
          rawExercise?.reps ??
            rawExercise?.repeticiones ??
            rawExercise?.rep ??
            '',
        ).trim()

        // Si la IA juntó todo en "4x10", lo separamos en series y reps.
        if (!parseSeries(rawSeries) && /^\d+\s*[x×]\s*.+/i.test(reps)) {
          const combined = reps.match(/^(\d+)\s*[x×]\s*(.+)$/i)
          rawSeries = combined[1]
          reps = combined[2].trim()
        }

        const series = Math.min(20, parseSeries(rawSeries))
        if (!series) {
          throw new Error(
            `${position}: "series" debe ser un número entero mayor a 0.`,
          )
        }

        if (!reps) reps = 'máx'
        reps = reps.slice(0, 24)

        return {
          bloque: String(
            rawExercise?.bloque ??
              rawExercise?.block ??
              rawExercise?.grupo ??
              '',
          )
            .trim()
            .slice(0, 40),
          name: exerciseName,
          series,
          reps,
          peso: Math.min(
            500,
            parseWeight(
              rawExercise?.peso ?? rawExercise?.weight ?? rawExercise?.kg ?? 0,
            ),
          ),
          nota: String(
            rawExercise?.nota ??
              rawExercise?.note ??
              rawExercise?.notes ??
              rawExercise?.comentario ??
              '',
          )
            .trim()
            .slice(0, 500),
          key: slugify(exerciseName),
        }
      })

    return { name, exercises }
  })
}

export default function RoutineImporter({ onSave, onBack }) {
  const [step, setStep] = useState(1)
  const [rawText, setRawText] = useState('')
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState('')
  const [preview, setPreview] = useState(null)
  const [cardio, setCardio] = useState('include')
  const [startMode, setStartMode] = useState(null)
  const [weeksCount, setWeeksCount] = useState(DEFAULT_ROUTINE_WEEKS)
  const [startWeek, setStartWeek] = useState(null)
  const [selectedDay, setSelectedDay] = useState(null)
  const prompt = buildAiPrompt(cardio)

  async function copyPrompt() {
    try {
      await navigator.clipboard.writeText(prompt)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 5000)
    } catch {
      setError(
        'No pudimos copiar automáticamente. Seleccioná el texto del prompt y copialo a mano.',
      )
    }
  }

  async function pasteResponse() {
    setError('')
    try {
      const text = await navigator.clipboard.readText()
      if (!text.trim()) {
        setError('El portapapeles está vacío. Copiá la respuesta de la IA primero.')
        return
      }
      setRawText(text.slice(0, MAX_ROUTINE_TEXT_LENGTH))
      setPreview(null)
    } catch {
      setError(
        'El navegador no nos dio permiso para leer el portapapeles. Tocá el cuadro y pegá con Ctrl+V.',
      )
    }
  }

  function validate() {
    setError('')
    try {
      const payload = extractJson(rawText)
      const parsed = normalizeImportedRoutine(payload)
      setPreview(parsed)
      setStartMode(null)
      setWeeksCount(getImportedRoutineWeeks(payload))
      setStartWeek(null)
      setSelectedDay(null)
      setStep(3)
    } catch (validationError) {
      setPreview(null)
      setError(
        validationError instanceof Error
          ? validationError.message
          : 'La respuesta de la IA no tiene el formato esperado.',
      )
    }
  }

  const totalExercises =
    preview?.reduce((sum, day) => sum + day.exercises.length, 0) ?? 0
  const canConfirm =
    Boolean(preview) &&
    (startMode === 'new' ||
      (startMode === 'started' &&
        startWeek !== null &&
        selectedDay !== null))

  function confirmRoutine() {
    if (!preview || !canConfirm) return
    onSave(preview, {
      weekIndex: startMode === 'new' ? 0 : startWeek,
      dayIndex: startMode === 'new' ? 0 : selectedDay,
    })
  }

  return (
    <div className="importer">
      <div className="importer__top">
        <button type="button" className="importer__back" onClick={onBack}>
          <ArrowLeft size={17} aria-hidden="true" />
          Volver
        </button>
        <div className="importer__steps" aria-label="Pasos del importador">
          {[1, 2, 3, 4].map((item) => (
            <span
              key={item}
              className={`importer__step${
                item === step ? ' is-active' : item < step ? ' is-done' : ''
              }`}
            >
              {item < step ? <Check size={13} aria-hidden="true" /> : `0${item}`}
            </span>
          ))}
        </div>
      </div>

      <header className="importer__head">
        <span className="importer__icon">
          <Sparkles size={21} aria-hidden="true" />
        </span>
        <div>
          <h2>Importar con IA</h2>
          <p>De una foto, PDF o mensaje de WhatsApp a tu plan en cuatro pasos.</p>
        </div>
      </header>

      {step === 1 && (
        <section className="importer__panel" aria-label="Paso 1">
          <div className="importer__panel-head">
            <span className="importer__number">Paso 1</span>
            <h3>Copiá el prompt</h3>
          </div>
          <p className="importer__copy">
            Abrí Gemini o ChatGPT, adjuntá la foto o el texto de tu rutina y pegá
            este prompt junto con ella.
          </p>

          <pre className="importer__prompt">{prompt}</pre>

          <div className="importer__cardio" role="group" aria-label="Cardio en la rutina">
            <span className="importer__cardio-label">
              ¿Incluir cardio en la rutina?
            </span>
            <div className="segmented">
              {[
                { id: 'omit', label: 'No incluir cardio' },
                { id: 'include', label: 'Incluir cardio en su orden original' },
              ].map((option) => (
                <button
                  key={option.id}
                  type="button"
                  className={`segmented__option${
                    cardio === option.id ? ' is-active' : ''
                  }`}
                  onClick={() => {
                    setCardio(option.id)
                    setCopied(false)
                  }}
                  aria-pressed={cardio === option.id}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            className="btn btn--primary btn--block"
            onClick={copyPrompt}
          >
            {copied ? (
              <ClipboardCheck size={18} aria-hidden="true" />
            ) : (
              <Copy size={18} aria-hidden="true" />
            )}
            {copied ? 'Prompt copiado' : 'Copiar prompt para IA'}
          </button>

          {copied && (
            <p className="importer__copied" role="status">
              <Check size={16} aria-hidden="true" />
              ¡Copiado! Pegalo en Gemini o ChatGPT junto con tu rutina
            </p>
          )}

          <button
            type="button"
            className="btn btn--ghost btn--block"
            onClick={() => {
              setError('')
              setStep(2)
            }}
          >
            Ya tengo la respuesta
          </button>
        </section>
      )}

      {step === 2 && (
        <section className="importer__panel" aria-label="Paso 2">
          <div className="importer__panel-head">
            <span className="importer__number">Paso 2</span>
            <h3>Pegá la respuesta</h3>
          </div>
          <p className="importer__copy">
            Pegá acá el JSON completo. Si la IA agregó texto o bloques de código,
            lo separamos automáticamente.
          </p>

          <label className="importer__field">
            <span>Respuesta de la IA</span>
            <textarea
              value={rawText}
              onChange={(event) => {
                setRawText(
                  event.target.value.slice(0, MAX_ROUTINE_TEXT_LENGTH),
                )
                setPreview(null)
                setError('')
              }}
              maxLength={MAX_ROUTINE_TEXT_LENGTH}
              rows={9}
              placeholder={'Pegá acá el JSON con "days" y "exercises"...'}
              spellCheck="false"
            />
          </label>

          <button
            type="button"
            className="btn btn--ghost btn--block"
            onClick={pasteResponse}
          >
            <Clipboard size={18} aria-hidden="true" />
            Pegar respuesta de la IA
          </button>

          <button
            type="button"
            className="btn btn--primary btn--block"
            onClick={validate}
            disabled={!rawText.trim()}
          >
            <ListChecks size={18} aria-hidden="true" />
            Validar y previsualizar
          </button>

          <button
            type="button"
            className="text-button importer__step-back"
            onClick={() => setStep(1)}
          >
            Volver al prompt
          </button>
        </section>
      )}

      {step === 3 && preview && (
        <section className="importer__panel" aria-label="Paso 3">
          <div className="importer__panel-head">
            <span className="importer__number">Paso 3</span>
            <h3>Revisá la rutina</h3>
          </div>
          <p className="importer__copy">
            Detectamos {preview.length} {preview.length === 1 ? 'día' : 'días'} y{' '}
            {totalExercises} ejercicios. Revisá que todo esté en su lugar.
          </p>

          <div className="importer-preview">
            {preview.map((day, dayIndex) => {
              // Se agrupan solo los bloques contiguos para no reordenar el día:
              // dos bloques de cardio separados se muestran en su posición real.
              const blocks = day.exercises.reduce((list, exercise) => {
                const bloque = exercise.bloque || 'Sin bloque'
                const previous = list[list.length - 1]
                if (previous?.bloque === bloque) previous.exercises.push(exercise)
                else list.push({ bloque, exercises: [exercise] })
                return list
              }, [])

              return (
                <article className="importer-preview__day" key={`${day.name}-${dayIndex}`}>
                  <header>
                    <span>Día {dayIndex + 1}</span>
                    <h4>{day.name}</h4>
                    <small>
                      {day.exercises.length} ejercicios · {blocks.length} bloques
                    </small>
                  </header>

                  <div className="importer-preview__blocks">
                    {blocks.map((group, groupIndex) => (
                      <div key={`${group.bloque}-${groupIndex}`}>
                        <p className="importer-preview__block">{group.bloque}</p>
                        <ul>
                          {group.exercises.map((exercise, exerciseIndex) => (
                            <li
                              key={`${exercise.key}-${groupIndex}-${exerciseIndex}`}
                            >
                              <span>{exercise.name}</span>
                              <strong>
                                {exercise.series} × {exercise.reps}
                                <small>
                                  {exercise.peso ? ` · ${exercise.peso} kg` : ''}
                                </small>
                              </strong>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </article>
              )
            })}
          </div>

          <div className="importer__save">
            <button
              type="button"
              className="btn btn--ghost"
              onClick={() => setStep(2)}
            >
              Volver
            </button>
            <button
              type="button"
              className="btn btn--yellow"
              onClick={() => {
                setError('')
                setStep(4)
              }}
            >
              Siguiente
            </button>
          </div>
        </section>
      )}

      {step === 4 && preview && (
        <section className="importer__panel" aria-label="Paso 4">
          <div className="importer__panel-head">
            <span className="importer__number">Paso 4</span>
            <h3>¿Es una rutina ya empezada?</h3>
          </div>
          <p className="importer__copy">
            Elegí desde dónde arranca tu progreso. Podés empezar por el Día 1 o
            marcar el día que te toca hoy.
          </p>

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
                  {preview.map((day, dayIndex) => (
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
              onClick={() => setStep(3)}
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
      )}

      {error && (
        <div className="inline-error" role="alert">
          <CircleAlert size={18} aria-hidden="true" />
          <p>{error}</p>
        </div>
      )}
    </div>
  )
}
