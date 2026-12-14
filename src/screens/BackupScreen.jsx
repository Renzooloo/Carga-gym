import { useEffect, useRef, useState } from 'react'
import {
  BookOpen,
  CheckCircle2,
  CircleAlert,
  Cloud,
  CloudOff,
  Download,
  Dumbbell,
  FileJson,
  HardDrive,
  LogIn,
  LogOut,
  Palette,
  RefreshCw,
  Share,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Timer,
  Upload,
  UserRound,
} from 'lucide-react'
import ImportRoutineModal from '../components/ImportRoutineModal.jsx'
import OnboardingTourModal from '../components/OnboardingTourModal.jsx'
import Sheet from '../components/Sheet.jsx'
import { useToast } from '../components/Toast.jsx'
import { downloadBackup, readFileAsText } from '../lib/backup.js'
import { parseBackupText, summarizeState } from '../lib/schema.js'
import {
  DEFAULT_REST_SECONDS,
  DEFAULT_THEME,
  MAX_REST_SECONDS,
  MIN_REST_SECONDS,
  REST_PRESETS,
  THEMES,
  normalizeRestSeconds,
  normalizeTheme,
} from '../lib/preferences.js'
import { trackRoutineLoad } from '../lib/supabase.js'
import {
  formatDateTime,
  formatDuration,
  formatRelative,
  formatShortDate,
} from '../lib/format.js'
import { useStore } from '../state/store.jsx'

export default function BackupScreen({
  install,
  onCreateManual,
  scrollToInstall = 0,
}) {
  const {
    state,
    dispatch,
    user,
    guest,
    syncStatus,
    lastSyncedAt,
    authError,
    signInWithGoogle,
    signOut,
    syncNow,
  } = useStore()
  const { toast } = useToast()
  const fileRef = useRef(null)
  const installCardRef = useRef(null)
  const [importError, setImportError] = useState('')
  const [pendingImport, setPendingImport] = useState(null)
  const [routineOpen, setRoutineOpen] = useState(false)
  const [tourOpen, setTourOpen] = useState(false)
  const [authBusy, setAuthBusy] = useState(false)
  const [syncing, setSyncing] = useState(false)
  const [installHighlighted, setInstallHighlighted] = useState(false)
  const [restDraft, setRestDraft] = useState(
    String(state.preferences?.restSeconds ?? DEFAULT_REST_SECONDS),
  )
  const summary = summarizeState(state)
  const sessionActive = Boolean(state.session)
  const activeTheme = normalizeTheme(state.preferences?.theme ?? DEFAULT_THEME)
  const restSeconds = normalizeRestSeconds(
    state.preferences?.restSeconds ?? DEFAULT_REST_SECONDS,
  )

  useEffect(() => {
    setRestDraft(String(restSeconds))
  }, [restSeconds])

  useEffect(() => {
    if (!scrollToInstall) return undefined
    const target = installCardRef.current
    if (!target) return undefined

    target.scrollIntoView({ behavior: 'smooth', block: 'center' })
    setInstallHighlighted(true)
    const timer = window.setTimeout(() => setInstallHighlighted(false), 2500)
    return () => window.clearTimeout(timer)
  }, [scrollToInstall])

  const syncLabel =
    syncStatus === 'syncing'
      ? 'Sincronizando…'
      : syncStatus === 'synced'
        ? lastSyncedAt
          ? `Sincronizado ${formatRelative(lastSyncedAt)}`
          : 'Sincronizado'
        : syncStatus === 'offline'
          ? 'Sin conexión · guardado local'
          : syncStatus === 'error'
            ? 'No se pudo sincronizar'
            : guest || !user
              ? 'Solo en este dispositivo'
              : 'Guardado local'

  const syncTone =
    syncStatus === 'synced' || syncStatus === 'syncing'
      ? 'success'
      : syncStatus === 'offline' || syncStatus === 'error' || user
        ? 'danger'
        : 'neutral'

  async function handleGoogle() {
    setAuthBusy(true)
    const result = await signInWithGoogle()
    setAuthBusy(false)
    if (!result.ok) toast(result.error, { tone: 'error' })
  }

  async function handleSync() {
    setSyncing(true)
    const result = await syncNow()
    setSyncing(false)
    toast(
      result.ok
        ? result.restored
          ? 'Recuperamos tu rutina desde la nube.'
          : 'Todo sincronizado.'
        : result.error,
      result.ok ? undefined : { tone: 'error' },
    )
  }

  async function handleSignOut() {
    setAuthBusy(true)
    await signOut()
    setAuthBusy(false)
    toast('Sesión cerrada. Tus datos siguen guardados en este dispositivo.')
  }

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
    const days = pendingImport.state?.plan?.weeks?.[0]?.days ?? []
    dispatch({ type: 'REPLACE_STATE', state: pendingImport.state })
    void trackRoutineLoad({ user, days, source: 'backup' })
    setPendingImport(null)
    toast('Respaldo importado. Tus datos están restaurados.')
  }

  function handleImportRoutine(days, start = {}) {
    const autoFilledWeights = Number(start.autoFilledWeights) || 0
    dispatch({
      type: 'REPLACE_ROUTINE',
      days,
      weekIndex: start.weekIndex,
      dayIndex: start.dayIndex,
    })
    void trackRoutineLoad({ user, days, source: start.source || 'import' })
    setRoutineOpen(false)
    toast(
      autoFilledWeights > 0
        ? `Rutina cargada. Se completaron automáticamente los pesos de ${autoFilledWeights} ${
            autoFilledWeights === 1 ? 'ejercicio' : 'ejercicios'
          } de tu rutina anterior.`
        : 'Rutina cargada correctamente.',
    )
  }

  function handleManualRoutine() {
    setRoutineOpen(false)
    onCreateManual?.()
  }

  async function handleInstall() {
    const accepted = await install.promptInstall()
    toast(accepted ? 'CARGA instalada en este dispositivo.' : 'Instalación cancelada.')
  }

  function chooseTheme(theme) {
    const next = normalizeTheme(theme)
    if (next === activeTheme) return
    dispatch({ type: 'SET_THEME', theme: next })
    const label = THEMES.find((item) => item.id === next)?.label ?? next
    toast(`Tema aplicado: ${label}`)
  }

  function chooseRestSeconds(seconds) {
    const next = normalizeRestSeconds(seconds)
    setRestDraft(String(next))
    if (next === restSeconds) return
    dispatch({ type: 'SET_REST_SECONDS', seconds: next })
    toast(`Descanso predeterminado: ${next} segundos`)
  }

  function handleRestSubmit(event) {
    event.preventDefault()
    const parsed = Number(restDraft)
    if (!Number.isFinite(parsed) || parsed <= 0) {
      toast('Ingresá un tiempo de descanso válido en segundos.', { tone: 'error' })
      return
    }
    chooseRestSeconds(parsed)
  }

  return (
    <div className="backup">
      <header className="screen-head">
        <div>
          <h1>Ajustes</h1>
          <p>Preferencias, respaldo de datos y cuenta en un solo lugar.</p>
        </div>
      </header>

      <button
        type="button"
        className="text-button backup__guide"
        onClick={() => setTourOpen(true)}
      >
        <BookOpen size={16} aria-hidden="true" />
        Ver guía rápida
      </button>

      <section
        className="backup-card backup-card--main backup-card--preferences"
        aria-labelledby="preferences-title"
      >
        <div className="backup-card__head">
          <span className="backup-card__icon">
            <SlidersHorizontal size={22} aria-hidden="true" />
          </span>
          <div>
            <h2 id="preferences-title">Preferencias</h2>
            <p>
              Elegí el tema de la app y cuánto descansás entre ejercicios.
            </p>
          </div>
        </div>

        <div className="settings-groups">
          <div className="advanced-group">
            <div className="advanced-group__head">
              <span className="advanced-group__icon">
                <Palette size={17} aria-hidden="true" />
              </span>
              <div>
                <h3>Tema de la aplicación</h3>
                <p>Elegí cómo se ve CARGA. El cambio se aplica al instante.</p>
              </div>
            </div>
            <div
              className="theme-options"
              role="group"
              aria-label="Tema de la aplicación"
            >
              {THEMES.map((theme) => {
                const selected = activeTheme === theme.id
                return (
                  <button
                    key={theme.id}
                    type="button"
                    className={`theme-option${
                      selected ? ' is-active' : ''
                    } theme-option--${theme.id}`}
                    onClick={() => chooseTheme(theme.id)}
                    aria-pressed={selected}
                  >
                    <span className="theme-option__preview" aria-hidden="true">
                      <span className="theme-option__preview-bar" />
                      <span className="theme-option__preview-body">
                        <span className="theme-option__preview-card" />
                        <span className="theme-option__preview-line" />
                      </span>
                    </span>
                    <span className="theme-option__text">
                      <strong>{theme.label}</strong>
                      <small>{theme.description}</small>
                    </span>
                    <span className="theme-option__check" aria-hidden="true">
                      {selected && <CheckCircle2 size={18} />}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>

          <div className="advanced-group">
            <div className="advanced-group__head">
              <span className="advanced-group__icon">
                <Timer size={17} aria-hidden="true" />
              </span>
              <div>
                <h3>Descanso predeterminado</h3>
                <p>
                  Segundos que arranca el temporizador al completar un
                  ejercicio.
                </p>
              </div>
            </div>

            <div
              className="rest-presets"
              role="group"
              aria-label="Accesos rápidos de descanso"
            >
              {REST_PRESETS.map((seconds) => (
                <button
                  key={seconds}
                  type="button"
                  className={`rest-preset${
                    restSeconds === seconds ? ' is-active' : ''
                  }`}
                  onClick={() => chooseRestSeconds(seconds)}
                  aria-pressed={restSeconds === seconds}
                >
                  {seconds}s
                </button>
              ))}
            </div>

            <form className="rest-custom" onSubmit={handleRestSubmit}>
              <label className="rest-custom__field">
                <span>Ajuste manual</span>
                <div className="rest-custom__control">
                  <input
                    type="number"
                    inputMode="numeric"
                    min={MIN_REST_SECONDS}
                    max={MAX_REST_SECONDS}
                    step={5}
                    value={restDraft}
                    onChange={(event) => setRestDraft(event.target.value)}
                    aria-label="Descanso predeterminado en segundos"
                  />
                  <span>segundos</span>
                </div>
              </label>
              <button type="submit" className="btn btn--ghost btn--small">
                Aplicar
              </button>
            </form>
            <p className="advanced-group__hint">
              Valor actual: <strong>{restSeconds} s</strong>. El botón +30 s
              sigue disponible durante el descanso.
            </p>
          </div>
        </div>
      </section>

      <section
        className="backup-card backup-card--main"
        aria-labelledby="backup-title"
      >
        <div className="backup-card__head">
          <span className="backup-card__icon">
            <HardDrive size={22} aria-hidden="true" />
          </span>
          <div>
            <h2 id="backup-title">Respaldo de datos</h2>
            <p>
              Exportá un JSON para no perder el plan, los pesos ni el historial
              si cambiás de teléfono o borrás los datos del sitio. El respaldo
              incluye tus preferencias de tema y descanso.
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

      <section
        className="backup-card backup-card--account"
        aria-labelledby="account-title"
      >
        <div className="backup-card__head">
          <span className="backup-card__icon">
            <UserRound size={22} aria-hidden="true" />
          </span>
          <div>
            <h2 id="account-title">Cuenta</h2>
            <p>
              Con una cuenta, tu rutina y tu historial se sincronizan entre
              dispositivos.
            </p>
          </div>
        </div>

        <div className={`account-status account-status--${syncTone}`}>
          <span
            className={`account-status__dot account-status__dot--${syncTone}`}
            aria-hidden="true"
          />
          <div>
            <strong>
              {user?.email ?? 'Sin cuenta (solo en este dispositivo)'}
            </strong>
            <span>{syncLabel}</span>
          </div>
          {user ? (
            <Cloud size={19} aria-hidden="true" />
          ) : (
            <CloudOff size={19} aria-hidden="true" />
          )}
        </div>

        {authError && (
          <div className="inline-error" role="alert">
            <CircleAlert size={18} aria-hidden="true" />
            <p>{authError}</p>
          </div>
        )}

        <div className="backup-card__actions">
          {user ? (
            <>
              <button
                type="button"
                className="btn btn--sync"
                onClick={handleSync}
                disabled={syncing || syncStatus === 'syncing'}
              >
                <RefreshCw
                  size={18}
                  aria-hidden="true"
                  className={syncing ? 'is-spinning' : undefined}
                />
                {syncing ? 'Sincronizando…' : 'Sincronizar ahora'}
              </button>
              <button
                type="button"
                className="btn btn--ghost btn--danger-text"
                onClick={handleSignOut}
                disabled={authBusy}
              >
                <LogOut size={18} aria-hidden="true" />
                Cerrar sesión
              </button>
            </>
          ) : (
            <button
              type="button"
              className="btn btn--yellow"
              onClick={handleGoogle}
              disabled={authBusy}
            >
              <LogIn size={18} aria-hidden="true" />
              {authBusy ? 'Abriendo Google…' : 'Continuar con Google'}
            </button>
          )}
          <button
            type="button"
            className="btn btn--ghost"
            onClick={() => setRoutineOpen(true)}
          >
            <Dumbbell size={18} aria-hidden="true" />
            Importar nueva rutina
          </button>
        </div>
      </section>

      <section
        ref={installCardRef}
        className={`backup-card backup-card--install${
          installHighlighted ? ' is-highlighted' : ''
        }`}
        aria-labelledby="install-title"
      >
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

      {routineOpen && (
        <ImportRoutineModal
          onClose={() => setRoutineOpen(false)}
          onConfirm={handleImportRoutine}
          onCreateManual={handleManualRoutine}
        />
      )}

      <OnboardingTourModal
        open={tourOpen}
        onClose={() => setTourOpen(false)}
      />
    </div>
  )
}
