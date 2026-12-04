import { useRef, useState } from 'react'
import * as XLSX from 'xlsx'
import {
  ArrowLeft,
  ArrowRight,
  CircleAlert,
  Download,
  FileSpreadsheet,
  PenLine,
  Sparkles,
  Upload,
  X,
} from 'lucide-react'
import Brand from './Brand.jsx'
import ProgressPicker from './ProgressPicker.jsx'
import RecommendedBadge from './RecommendedBadge.jsx'
import RoutineImporter from './RoutineImporter.jsx'
import { useToast } from './Toast.jsx'
import { useStore } from '../state/store.jsx'
import { trackRoutineLoad } from '../lib/supabase.js'
import { MAX_DAYS } from '../lib/schema.js'

const TEMPLATE_HEADERS = ['Dia', 'Bloque', 'Ejercicio', 'Series', 'Reps', 'Peso', 'Nota']

function normalizeHeader(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase()
}

function pickColumn(row, name) {
  const target = normalizeHeader(name)
  const key = Object.keys(row).find((item) => normalizeHeader(item) === target)
  return key ? row[key] : ''
}

function parseNumber(value, fallback = 0) {
  const parsed = Number(String(value ?? '').replace(/kg/gi, '').replace(',', '.').trim())
  return Number.isFinite(parsed) ? parsed : fallback
}

function readFileAsArrayBuffer(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = () => reject(new Error('No pudimos leer el archivo.'))
    reader.readAsArrayBuffer(file)
  })
}

function parseSpreadsheetRows(rows) {
  const days = []
  const byName = new Map()

  rows.forEach((row, index) => {
    const dayName = String(pickColumn(row, 'Dia') ?? '').trim()
    const exerciseName = String(pickColumn(row, 'Ejercicio') ?? '').trim()
    if (!dayName && !exerciseName) return
    if (!exerciseName) {
      throw new Error(
        `Fila ${index + 2}: falta el nombre del ejercicio en la columna "Ejercicio".`,
      )
    }

    const resolvedDay = dayName || 'Día 1'
    let day = byName.get(resolvedDay)
    if (!day) {
      if (days.length >= MAX_DAYS) {
        throw new Error(
          `CARGA admite hasta ${MAX_DAYS} días por semana. Reducí los días del archivo o dividí la rutina.`,
        )
      }
      day = { name: resolvedDay, exercises: [] }
      byName.set(resolvedDay, day)
      days.push(day)
    }

    day.exercises.push({
      bloque: String(pickColumn(row, 'Bloque') ?? '').trim(),
      name: exerciseName,
      series: Math.max(1, Math.round(parseNumber(pickColumn(row, 'Series'), 3))),
      reps: String(pickColumn(row, 'Reps') ?? '10').trim() || '10',
      peso: Math.max(0, parseNumber(pickColumn(row, 'Peso'), 0)),
      nota: String(pickColumn(row, 'Nota') ?? '').trim(),
    })
  })

  if (!days.length) {
    throw new Error(
      'El archivo no tiene filas válidas. Usá las columnas Dia, Bloque, Ejercicio, Series, Reps, Peso y Nota.',
    )
  }

  return days
}

export default function OnboardingRoutineScreen({ onDone, onClose }) {
  const { dispatch, user } = useStore()
  const { toast } = useToast()
  const fileRef = useRef(null)
  const [mode, setMode] = useState('options')
  const [excelDays, setExcelDays] = useState(null)
  const [fileName, setFileName] = useState('')
  const [error, setError] = useState('')
  const [scratchDays, setScratchDays] = useState(1)
  const [startWeek, setStartWeek] = useState(0)
  const [startDay, setStartDay] = useState(0)

  function finish(target = 'today') {
    onDone?.(target)
  }

  function saveRoutine(days, target = 'today', start = {}) {
    const weekIndex = Number.isInteger(start.weekIndex)
      ? start.weekIndex
      : startWeek
    const dayIndex = Number.isInteger(start.dayIndex) ? start.dayIndex : startDay
    dispatch({
      type: 'REPLACE_ROUTINE',
      days,
      weekIndex,
      dayIndex,
    })
    void trackRoutineLoad({
      user,
      days,
      source: start.source || 'import',
    })
    const exercises = days.reduce((sum, day) => sum + day.exercises.length, 0)
    toast(
      `Rutina guardada: ${days.length} ${days.length === 1 ? 'día' : 'días'} · ${exercises} ejercicios.`,
    )
    finish(target)
  }

  function createScratchRoutine() {
    const days = Array.from({ length: scratchDays }, (_, index) => ({
      name: `Día ${index + 1}`,
      exercises: [],
    }))
    dispatch({
      type: 'REPLACE_ROUTINE',
      days,
      weekIndex: startWeek,
      dayIndex: Math.min(startDay, scratchDays - 1),
    })
    void trackRoutineLoad({ user, days, source: 'manual' })
    toast(
      `Rutina creada con ${scratchDays} ${
        scratchDays === 1 ? 'día' : 'días'
      }. Agregá los ejercicios desde Plan.`,
    )
    finish('plan')
  }

  function downloadTemplate() {
    const sheet = XLSX.utils.aoa_to_sheet([
      TEMPLATE_HEADERS,
      ['Día 1', 'Calentamiento', 'Movilidad de cadera', 2, '8', 0, ''],
      ['Día 1', 'Pecho', 'Press plano', 3, '10', 20, 'Subir 2,5 kg la próxima'],
      ['Día 2', 'Espalda', 'Remo en polea', 3, '12', 25, ''],
    ])
    sheet['!cols'] = TEMPLATE_HEADERS.map((header) => ({
      wch: header === 'Ejercicio' || header === 'Nota' ? 30 : 12,
    }))
    const book = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(book, sheet, 'Rutina')
    XLSX.writeFile(book, 'carga-plantilla-rutina.xlsx')
  }

  async function handleFile(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    setError('')
    setExcelDays(null)
    try {
      const buffer = await readFileAsArrayBuffer(file)
      const workbook = XLSX.read(buffer, { type: 'array' })
      const sheet = workbook.Sheets[workbook.SheetNames[0]]
      if (!sheet) throw new Error('El archivo no tiene hojas para leer.')
      const rows = XLSX.utils.sheet_to_json(sheet, { defval: '', raw: false })
      const days = parseSpreadsheetRows(rows)
      setExcelDays(days)
      setFileName(file.name)
    } catch (fileError) {
      setError(
        fileError instanceof Error
          ? fileError.message
          : 'No pudimos leer el archivo. Revisá el formato de la plantilla.',
      )
    }
  }

  return (
    <div className={`onboarding${onClose ? ' onboarding--overlay' : ''}`}>
      <header className="onboarding__top">
        <Brand />
        {onClose ? (
          <button
            type="button"
            className="icon-button icon-button--dark"
            onClick={onClose}
            aria-label="Cerrar configuración de rutina"
          >
            <X size={20} aria-hidden="true" />
          </button>
        ) : (
          <span className="onboarding__step-label">Configuración inicial</span>
        )}
      </header>

      <main className="onboarding__inner">
        {mode === 'options' && (
          <>
            <div className="onboarding__intro">
              <span className="onboarding__kicker">Primer paso</span>
              <h1>Armá tu rutina</h1>
              <p>
                Elegí cómo cargar tus días. Después podés editarlos desde Plan
                cuando quieras.
              </p>
            </div>

            <div className="onboarding__options">
              <button
                type="button"
                className="onboarding-option onboarding-option--featured"
                onClick={() => setMode('ai')}
              >
                <span className="onboarding-option__icon">
                  <Sparkles size={23} aria-hidden="true" />
                </span>
                <span className="onboarding-option__body">
                  <RecommendedBadge />
                  <strong>Importar con IA</strong>
                  <small>Desde foto, PDF o WhatsApp</small>
                </span>
                <ArrowRight size={19} aria-hidden="true" />
              </button>

              <button
                type="button"
                className="onboarding-option"
                onClick={() => {
                  setError('')
                  setMode('excel')
                }}
              >
                <span className="onboarding-option__icon">
                  <FileSpreadsheet size={23} aria-hidden="true" />
                </span>
                <span className="onboarding-option__body">
                  <strong>Importar desde Excel / CSV</strong>
                  <small>Subí tu planilla y ordenamos los bloques</small>
                </span>
                <ArrowRight size={19} aria-hidden="true" />
              </button>

              <button
                type="button"
                className="onboarding-option"
                onClick={() => {
                  setError('')
                  setMode('scratch')
                }}
              >
                <span className="onboarding-option__icon">
                  <PenLine size={23} aria-hidden="true" />
                </span>
                <span className="onboarding-option__body">
                  <strong>Crear rutina desde cero</strong>
                  <small>Elegí con cuántos días arrancar y completalos en Plan</small>
                </span>
                <ArrowRight size={19} aria-hidden="true" />
              </button>
            </div>

            <p className="onboarding__footnote">
              Podés importar una rutina nueva más adelante desde Respaldo.
            </p>
          </>
        )}

        {mode === 'scratch' && (
          <section className="onboarding-scratch">
            <button
              type="button"
              className="importer__back"
              onClick={() => {
                setError('')
                setMode('options')
              }}
            >
              <ArrowLeft size={17} aria-hidden="true" />
              Volver
            </button>

            <header className="importer__head">
              <span className="importer__icon">
                <PenLine size={21} aria-hidden="true" />
              </span>
              <div>
                <h2>Crear rutina desde cero</h2>
                <p>Elegí la cantidad inicial de días y completalos en Plan.</p>
              </div>
            </header>

            <div className="onboarding-scratch__panel">
              <span className="onboarding__kicker">Días iniciales</span>
              <div className="day-count" role="group" aria-label="Cantidad de días">
                {Array.from({ length: MAX_DAYS }, (_, index) => index + 1).map(
                  (count) => (
                    <button
                      key={count}
                      type="button"
                      className={`day-count__option${
                        scratchDays === count ? ' is-active' : ''
                      }`}
                      onClick={() => {
                        setScratchDays(count)
                        setStartDay((current) => Math.min(current, count - 1))
                      }}
                      aria-pressed={scratchDays === count}
                    >
                      <strong>{count}</strong>
                      <small>{count === 1 ? 'día' : 'días'}</small>
                    </button>
                  ),
                )}
              </div>
              <p className="onboarding-scratch__hint">
                Después vas a poder agregar, renombrar o eliminar días desde Plan.
              </p>
            </div>

            <ProgressPicker
              week={startWeek}
              day={Math.min(startDay, scratchDays - 1)}
              daysCount={scratchDays}
              onWeekChange={setStartWeek}
              onDayChange={setStartDay}
            />

            <button
              type="button"
              className="btn btn--yellow btn--block"
              onClick={createScratchRoutine}
            >
              Crear rutina con {scratchDays}{' '}
              {scratchDays === 1 ? 'día' : 'días'}
            </button>
          </section>
        )}

        {mode === 'ai' && (
          <RoutineImporter
            onSave={(days, start) =>
              saveRoutine(days, 'today', { ...start, source: 'ai' })
            }
            onBack={() => {
              setError('')
              setMode('options')
            }}
          />
        )}

        {mode === 'excel' && (
          <section className="onboarding-excel">
            <button
              type="button"
              className="importer__back"
              onClick={() => {
                setError('')
                setExcelDays(null)
                setMode('options')
              }}
            >
              <ArrowLeft size={17} aria-hidden="true" />
              Volver
            </button>

            <header className="importer__head">
              <span className="importer__icon">
                <FileSpreadsheet size={21} aria-hidden="true" />
              </span>
              <div>
                <h2>Importar desde Excel / CSV</h2>
                <p>Subí un archivo con una fila por ejercicio.</p>
              </div>
            </header>

            <button
              type="button"
              className="btn btn--ghost btn--block"
              onClick={downloadTemplate}
            >
              <Download size={18} aria-hidden="true" />
              Descargar plantilla Excel
            </button>

            <button
              type="button"
              className="btn btn--primary btn--block"
              onClick={() => fileRef.current?.click()}
            >
              <Upload size={18} aria-hidden="true" />
              Elegir archivo .xlsx o .csv
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".xlsx,.xls,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              className="sr-only"
              onChange={handleFile}
              tabIndex={-1}
            />

            <p className="onboarding-excel__hint">
              Columnas: <strong>Dia</strong>, <strong>Bloque</strong>,{' '}
              <strong>Ejercicio</strong>, <strong>Series</strong>,{' '}
              <strong>Reps</strong>, <strong>Peso</strong>, <strong>Nota</strong>.
            </p>

            {error && (
              <div className="inline-error" role="alert">
                <CircleAlert size={18} aria-hidden="true" />
                <p>{error}</p>
              </div>
            )}

            {excelDays && (
              <div className="onboarding-excel__preview">
                <div className="onboarding-excel__file">
                  <FileSpreadsheet size={17} aria-hidden="true" />
                  <strong>{fileName}</strong>
                </div>

                {excelDays.map((day, dayIndex) => (
                  <article key={day.name} className="onboarding-excel__day">
                    <header>
                      <span>Día {dayIndex + 1}</span>
                      <h3>{day.name}</h3>
                    </header>
                    <p>
                      {day.exercises.length} ejercicios ·{' '}
                      {day.exercises.reduce((sum, item) => sum + item.series, 0)}{' '}
                      series
                    </p>
                  </article>
                ))}

                <ProgressPicker
                  week={startWeek}
                  day={Math.min(startDay, excelDays.length - 1)}
                  daysCount={excelDays.length}
                  onWeekChange={setStartWeek}
                  onDayChange={setStartDay}
                />

                <button
                  type="button"
                  className="btn btn--yellow btn--block"
                  onClick={() =>
                    saveRoutine(excelDays, 'today', { source: 'excel' })
                  }
                >
                  Guardar rutina y empezar
                </button>
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  )
}
