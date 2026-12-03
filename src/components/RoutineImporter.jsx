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
import ProgressPicker from './ProgressPicker.jsx'
import { MAX_DAYS } from '../lib/schema.js'
import { slugify } from '../lib/utils.js'

export const CARDIO_RULES = {
  omit: 'Omití por completo cualquier ejercicio de cardio o aeróbico (bicicleta, cinta, elíptico, caminata, trote, remo, etc.) y devolvé únicamente los ejercicios de fuerza/pesas.',
  include:
    'Incluí los ejercicios de cardio respetando EXACTAMENTE la posición y el orden en que aparecen en la rutina original (por ejemplo, si aparece bicicleta al inicio, en el medio entre ejercicios y al final, mantenelos separados en cada una de esas posiciones sin agruparlos ni juntarlos).',
}

const PROMPT_BASE = `Convertí la rutina de gimnasio de la imagen o texto que te paso ÚNICAMENTE en un bloque JSON válido con esta estructura exacta, sin agregar texto ni explicaciones fuera del JSON:
{"days":[{"name":"Nombre del día (ej: Pecho y Tríceps)","exercises":[{"bloque":"Grupo opcional (ej: Calentamiento, Pecho) o vacío","name":"Nombre del ejercicio","series":3,"reps":"10","peso":0,"nota":""}]}]}
Reglas: "series" debe ser número entero; "reps" debe ser texto entre comillas (ej: "10", "8/8", "30\\""); "peso" debe ser número (0 si es sin peso o peso corporal).`

export function buildAiPrompt(cardioMode = 'include') {
  const rule = CARDIO_RULES[cardioMode] ?? CARDIO_RULES.include
  return `${PROMPT_BASE}\nCardio: ${rule}`
}

export const AI_PROMPT = buildAiPrompt('include')

function extractJson(rawText) {
  const text = String(rawText ?? '').trim()
  if (!text) throw new Error('Pegá primero la respuesta de la IA.')

  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i)
  const candidate = fenced ? fenced[1].trim() : text
  const start = candidate.indexOf('{')
  const end = candidate.lastIndexOf('}')

  if (start < 0 || end <= start) {
    throw new Error(
      'No encontramos un objeto JSON. La respuesta debe incluir {"days":[...]}.',
    )
  }

  try {
    return JSON.parse(candidate.slice(start, end + 1))
  } catch {
    throw new Error(
      'El JSON está incompleto o tiene una coma/llave de más. Copiá la respuesta completa de la IA y probá otra vez.',
    )
  }
}

export function normalizeImportedRoutine(payload) {
  const rawDays = Array.isArray(payload?.days)
    ? payload.days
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
    const name = String(rawDay?.name ?? rawDay?.title ?? '').trim()
    if (!name) {
      throw new Error(`El día ${dayIndex + 1} no tiene nombre. Agregá "name".`)
    }

    const rawExercises = rawDay?.exercises
    if (!Array.isArray(rawExercises) || !rawExercises.length) {
      throw new Error(`El día "${name}" no tiene ejercicios cargados.`)
    }

    const exercises = rawExercises.map((rawExercise, exerciseIndex) => {
      const exerciseName = String(rawExercise?.name ?? '').trim()
      const position = `Día "${name}", ejercicio ${exerciseIndex + 1}`

      if (!exerciseName) {
        throw new Error(`${position}: falta el campo "name".`)
      }

      const series = Number(rawExercise?.series)
      if (!Number.isFinite(series) || series < 1) {
        throw new Error(
          `${position}: "series" debe ser un número entero mayor a 0.`,
        )
      }

      const reps = String(rawExercise?.reps ?? '').trim()
      if (!reps) {
        throw new Error(
          `${position}: "reps" debe ser texto, por ejemplo "10" o "8/8".`,
        )
      }

      const peso = Number(rawExercise?.peso ?? rawExercise?.weight ?? 0)

      return {
        bloque: String(rawExercise?.bloque ?? '').trim(),
        name: exerciseName,
        series: Math.round(series),
        reps,
        peso: Number.isFinite(peso) ? peso : 0,
        nota: String(rawExercise?.nota ?? rawExercise?.note ?? '').trim(),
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
  const [startWeek, setStartWeek] = useState(0)
  const [startDay, setStartDay] = useState(0)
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
      setRawText(text)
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
      const parsed = normalizeImportedRoutine(extractJson(rawText))
      setPreview(parsed)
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

  return (
    <div className="importer">
      <div className="importer__top">
        <button type="button" className="importer__back" onClick={onBack}>
          <ArrowLeft size={17} aria-hidden="true" />
          Volver
        </button>
        <div className="importer__steps" aria-label="Pasos del importador">
          {[1, 2, 3].map((item) => (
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
          <p>De una foto, PDF o mensaje de WhatsApp a tu plan en tres pasos.</p>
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
                setRawText(event.target.value)
                setPreview(null)
                setError('')
              }}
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
            <h3>Revisá y guardá</h3>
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

          <ProgressPicker
            week={startWeek}
            day={Math.min(startDay, preview.length - 1)}
            daysCount={preview.length}
            onWeekChange={setStartWeek}
            onDayChange={setStartDay}
          />

          <div className="importer__save">
            <button
              type="button"
              className="btn btn--ghost"
              onClick={() => setStep(2)}
            >
              Corregir
            </button>
            <button
              type="button"
              className="btn btn--yellow"
              onClick={() =>
                onSave(preview, {
                  weekIndex: startWeek,
                  dayIndex: Math.min(startDay, preview.length - 1),
                })
              }
            >
              Guardar rutina y empezar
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
