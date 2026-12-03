import { useRef, useState } from 'react'
import {
  CheckCircle2,
  CircleAlert,
  Download,
  FileJson,
  HardDrive,
  Share,
  ShieldCheck,
  Smartphone,
  Upload,
} from 'lucide-react'
import Sheet from '../components/Sheet.jsx'
import { useToast } from '../components/Toast.jsx'
import { downloadBackup, readFileAsText } from '../lib/backup.js'
import { parseBackupText, summarizeState } from '../lib/schema.js'
import {
  formatDateTime,
  formatDuration,
  formatRelative,
  formatShortDate,
} from '../lib/format.js'
import { useStore } from '../state/store.jsx'

export default function BackupScreen({ install }) {
  const { state, dispatch } = useStore()
  const { toast } = useToast()
  const fileRef = useRef(null)
  const [importError, setImportError] = useState('')
  const [pendingImport, setPendingImport] = useState(null)
  const summary = summarizeState(state)
  const sessionActive = Boolean(state.session)

  function handleExport() {
    try {
      const filename = downloadBackup(state)
      dispatch({ type: 'MARK_EXPORTED', at: Date.now() })
      toast(`Respaldo exportado: ${filename}`)
    } catch {
      toast('No pudimos exportar el respaldo. Probá de nuevo.', { tone: 'error' })
    }
  }

  async function handleFile(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setImportError('')

    try {
      const text = await readFileAsText(file)
      const parsed = parseBackupText(text)
      setPendingImport(parsed)
    } catch (error) {
      setImportError(
        error instanceof Error
          ? error.message
          : 'No pudimos leer el archivo. Verificá que sea un respaldo de CARGA.',
      )
    }
  }

  function confirmImport() {
    if (!pendingImport) return
    dispatch({ type: 'REPLACE_STATE', state: pendingImport.state })
    setPendingImport(null)
    toast('Respaldo importado. Tus datos están restaurados.')
  }

  async function handleInstall() {
    const accepted = await install.promptInstall()
    toast(accepted ? 'CARGA instalada en este dispositivo.' : 'Instalación cancelada.')
  }

  return (
    <div className="backup">
      <header className="screen-head">
        <div>
          <h1>Respaldo</h1>
          <p>Tus datos viven solo en este navegador.</p>
        </div>
      </header>

      <section className="backup-card backup-card--main" aria-labelledby="backup-title">
        <div className="backup-card__head">
          <span className="backup-card__icon">
            <HardDrive size={22} aria-hidden="true" />
          </span>
          <div>
            <h2 id="backup-title">Guardá una copia</h2>
            <p>
              Exportá un JSON para no perder el plan, los pesos ni el historial si
              cambiás de teléfono o borrás los datos del sitio.
            </p>
          </div>
        </div>

        <div className="backup-card__actions">
          <button type="button" className="btn btn--primary btn--block" onClick={handleExport}>
            <Download size={19} aria-hidden="true" />
            Exportar respaldo (JSON)
          </button>
          <button
            type="button"
            className="btn btn--ghost btn--block"
            onClick={() => fileRef.current?.click()}
          >
            <Upload size={19} aria-hidden="true" />
            Importar respaldo (JSON)
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".json,application/json"
            className="sr-only"
            onChange={handleFile}
            tabIndex={-1}
          />
        </div>

        {importError && (
          <div className="inline-error" role="alert">
            <CircleAlert size={18} aria-hidden="true" />
            <p>{importError}</p>
          </div>
        )}

        <dl className="backup-stats">
          <div>
            <dt>Plan</dt>
            <dd>
              {summary.weeks} semanas · {summary.exercises} ejercicios
            </dd>
          </div>
          <div>
            <dt>Historial</dt>
            <dd>{summary.history} sesiones</dd>
          </div>
          <div>
            <dt>Última exportación</dt>
            <dd>
              {state.meta.lastExportedAt
                ? `${formatShortDate(state.meta.lastExportedAt)} · ${formatRelative(
                    state.meta.lastExportedAt,
                  )}`
                : 'Todavía no exportaste'}
            </dd>
          </div>
        </dl>
      </section>

      <section className="backup-card" aria-labelledby="install-title">
        <div className="backup-card__head">
          <span className="backup-card__icon">
            <Smartphone size={22} aria-hidden="true" />
          </span>
          <div>
            <h2 id="install-title">Usala en el gimnasio</h2>
            <p>
              Instalada en la pantalla de inicio abre sin barra del navegador y
              funciona sin conexión.
            </p>
          </div>
        </div>

        {install.installed ? (
          <p className="install-status">
            <CheckCircle2 size={18} aria-hidden="true" />
            CARGA está instalada en este dispositivo.
          </p>
        ) : install.canInstall ? (
          <button type="button" className="btn btn--ghost btn--block" onClick={handleInstall}>
            <Download size={19} aria-hidden="true" />
            Instalar app
          </button>
        ) : install.isIOS ? (
          <p className="install-walkthrough">
            <Share size={18} aria-hidden="true" />
            En Safari, tocá Compartir y después “Agregar a pantalla de inicio”.
          </p>
        ) : (
          <p className="install-walkthrough">
            <Smartphone size={18} aria-hidden="true" />
            Abrí esta página en el navegador del celular y elegí “Agregar a pantalla
            de inicio”.
          </p>
        )}
      </section>

      <section className="backup-card" aria-labelledby="history-title">
        <div className="backup-card__head">
          <span className="backup-card__icon">
            <FileJson size={22} aria-hidden="true" />
          </span>
          <div>
            <h2 id="history-title">Sesiones terminadas</h2>
            <p>Un registro de lo que ya hiciste en este plan.</p>
          </div>
        </div>

        {state.history.length ? (
          <ol className="history-list">
            {state.history.slice(0, 12).map((entry) => (
              <li key={entry.id}>
                <div className="history-list__text">
                  <strong>{entry.dayTitle}</strong>
                  <span>
                    {formatDateTime(entry.endedAt)} · {formatDuration(entry.duration)}
                  </span>
                </div>
                <span className="history-list__count">
                  {entry.done}/{entry.total}
                </span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="empty-copy">
            Todavía no terminaste ninguna sesión. Cuando termines la primera, va a
            aparecer acá.
          </p>
        )}
      </section>

      <p className="backup__footnote">
        <ShieldCheck size={16} aria-hidden="true" />
        Guardado automático activo. Exportá un respaldo de vez en cuando: el
        navegador puede borrar los datos si no usás la app.
      </p>

      <Sheet
        open={Boolean(pendingImport)}
        onClose={() => setPendingImport(null)}
        title="Importar respaldo"
        tone="light"
        size="auto"
      >
        {pendingImport && (
          <>
            <div className="dialog-copy">
              <p>
                Respaldo del{' '}
                <strong>
                  {pendingImport.exportedAt
                    ? formatDateTime(pendingImport.exportedAt)
                    : 'sin fecha'}
                </strong>
                .
              </p>
              <p>
                {pendingImport.summary.weeks} semanas ·{' '}
                {pendingImport.summary.exercises} ejercicios ·{' '}
                {pendingImport.summary.history} sesiones en el historial.
              </p>
              <p>
                Se reemplazan el plan, los pesos y el historial actuales.
                {sessionActive
                  ? ' También se descarta la sesión en curso.'
                  : ''}
              </p>
            </div>
            <div className="dialog-actions">
              <button
                type="button"
                className="btn btn--ghost"
                onClick={() => setPendingImport(null)}
              >
                Cancelar
              </button>
              <button type="button" className="btn btn--primary" onClick={confirmImport}>
                Importar y reemplazar
              </button>
            </div>
          </>
        )}
      </Sheet>
    </div>
  )
}
