import { useEffect, useState } from 'react'
import { RefreshCw, TriangleAlert, X } from 'lucide-react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import ActiveSessionBar from './components/ActiveSessionBar.jsx'
import AdminPanel from './components/AdminPanel.jsx'
import Brand from './components/Brand.jsx'
import CycleCompletedModal from './components/CycleCompletedModal.jsx'
import CyclePendingWarningModal from './components/CyclePendingWarningModal.jsx'
import ImportRoutineModal from './components/ImportRoutineModal.jsx'
import { BottomNav, MobileHeader, Sidebar } from './components/Navigation.jsx'
import OnboardingTourModal, {
  hasCompletedTour,
} from './components/OnboardingTourModal.jsx'
import SummarySheet from './components/SummarySheet.jsx'
import { useToast } from './components/Toast.jsx'
import WelcomeScreen from './components/WelcomeScreen.jsx'
import BackupScreen from './screens/BackupScreen.jsx'
import PlanScreen from './screens/PlanScreen.jsx'
import ResumenScreen from './screens/ResumenScreen.jsx'
import TodayScreen from './screens/TodayScreen.jsx'
import WorkoutScreen from './screens/WorkoutScreen.jsx'
import { buildSessionSummary, useStore } from './state/store.jsx'
import {
  pingAnonymousDevice,
  supabase,
  trackAppEntry,
  trackRoutineLoad,
} from './lib/supabase.js'
import { useInstallPrompt } from './lib/useInstallPrompt.js'

const INSTALL_BANNER_KEY = 'carga_install_banner_dismissed'

function readInstallBannerDismissed() {
  try {
    return window.localStorage.getItem(INSTALL_BANNER_KEY) === 'true'
  } catch {
    return false
  }
}

export default function App() {
  const {
    state,
    dispatch,
    storageError,
    startupNotice,
    dismissStartupNotice,
    user,
    guest,
    authLoading,
    signOut,
  } = useStore()
  const { toast } = useToast()
  const install = useInstallPrompt()
  const [view, setView] = useState('today')
  const [workoutOpen, setWorkoutOpen] = useState(false)
  const [summary, setSummary] = useState(null)
  const [updateDismissed, setUpdateDismissed] = useState(false)
  const [routineOpen, setRoutineOpen] = useState(false)
  const [planEditRequest, setPlanEditRequest] = useState(null)
  const [adminReturnView, setAdminReturnView] = useState('today')
  const [tourOpen, setTourOpen] = useState(false)
  const [installFocus, setInstallFocus] = useState(0)
  const [installBannerDismissed, setInstallBannerDismissed] = useState(
    readInstallBannerDismissed,
  )
  const [cycleWarningOpen, setCycleWarningOpen] = useState(false)
  const [isAdmin, setIsAdmin] = useState(false)

  const planDays = state.plan.weeks[0]?.days ?? []
  const isBrandNew =
    planDays.length === 0 &&
    state.history.length === 0 &&
    !state.archivedRoutine &&
    (state.routineHistory?.length ?? 0) === 0
  const navLocked = isBrandNew
  const activeView = navLocked ? 'today' : view
  const showSessionBar =
    Boolean(state.session) &&
    !workoutOpen &&
    (activeView === 'resumen' ||
      activeView === 'plan' ||
      activeView === 'backup')
  const showInstallBanner =
    planDays.length > 0 &&
    !install.installed &&
    !tourOpen &&
    hasCompletedTour() &&
    !installBannerDismissed

  const {
    needRefresh: [needRefresh],
    offlineReady: [offlineReady],
    updateServiceWorker,
  } = useRegisterSW()

  useEffect(() => {
    if (offlineReady) toast('CARGA quedó lista para usar sin conexión.')
  }, [offlineReady, toast])

  useEffect(() => {
    if (!state.session && workoutOpen) setWorkoutOpen(false)
  }, [state.session, workoutOpen])

  useEffect(() => {
    if (authLoading) return
    void pingAnonymousDevice(Boolean(user))
    void trackAppEntry({ user })
  }, [authLoading, user?.id, user?.email])

  useEffect(() => {
    if (!user?.id || !supabase) {
      setIsAdmin(false)
      return undefined
    }

    let cancelled = false

    async function loadAdminStatus() {
      try {
        const { data, error } = await supabase.rpc('is_admin')
        if (cancelled) return
        setIsAdmin(!error && Boolean(data))
      } catch {
        if (!cancelled) setIsAdmin(false)
      }
    }

    loadAdminStatus()
    return () => {
      cancelled = true
    }
  }, [user?.id])

  useEffect(() => {
    if (!isAdmin && view === 'admin') setView('today')
  }, [isAdmin, view])

  function changeView(nextView) {
    setView(nextView)
    window.scrollTo({ top: 0, behavior: 'instant' })
  }

  function handleOpenInstallSection() {
    changeView('backup')
    setInstallFocus(Date.now())
  }

  function handleDismissInstallBanner() {
    try {
      window.localStorage.setItem(INSTALL_BANNER_KEY, 'true')
    } catch {
      // Si no se puede guardar, igual ocultamos el banner en esta sesión.
    }
    setInstallBannerDismissed(true)
  }

  function toggleAdmin() {
    if (!isAdmin) return
    if (view === 'admin') {
      changeView(adminReturnView)
      return
    }
    setAdminReturnView(view)
    changeView('admin')
  }

  function handleStart(dayIndex) {
    if (state.cycleFinishedPending && !state.session) {
      setCycleWarningOpen(true)
      return
    }

    if (!state.session) {
      dispatch({
        type: 'START_SESSION',
        day: Number.isInteger(dayIndex) ? dayIndex : undefined,
      })
    }
    setWorkoutOpen(true)
  }

  function handleFinish() {
    const finished = buildSessionSummary(state)
    if (!finished) return
    dispatch({ type: 'FINISH_SESSION', endedAt: finished.endedAt })
    setWorkoutOpen(false)
    setView('today')
    setSummary(finished)
  }

  function handleDiscard() {
    dispatch({ type: 'DISCARD_SESSION' })
    setWorkoutOpen(false)
    toast('Sesión descartada')
  }

  function handleContinueCycle() {
    dispatch({ type: 'CONTINUE_CYCLE' })
    setSummary(null)
    setView('today')
    toast('Nuevo bloque iniciado. Seguimos con la misma rutina.')
  }

  function handleNewCycle() {
    dispatch({ type: 'START_NEW_CYCLE' })
    setSummary(null)
    setView('today')
    setRoutineOpen(true)
  }

  function handleDeferCycle() {
    dispatch({ type: 'DEFER_CYCLE_PROMPT' })
    toast('Podés elegir cómo seguir desde el aviso de Hoy.')
  }

  function handleWarningLoadNew() {
    setCycleWarningOpen(false)
    handleNewCycle()
  }

  function handleWarningKeepOld() {
    const firstDay = state.plan.weeks[0]?.days?.[0]
    setCycleWarningOpen(false)
    dispatch({ type: 'CONTINUE_CYCLE' })
    setView('today')

    if (!firstDay?.exercises.length) {
      setView('plan')
      toast('La rutina no tiene ejercicios en el Día 1. Editala desde Plan.')
      return
    }

    dispatch({ type: 'START_SESSION', day: 0 })
    setWorkoutOpen(true)
    toast('Seguimos con tu rutina. Semana 1 · Día 1.')
  }

  function handleImportRoutine(days, start = {}) {
    const firstRoutine =
      planDays.length === 0 &&
      state.history.length === 0 &&
      !state.archivedRoutine &&
      (state.routineHistory?.length ?? 0) === 0
    const autoFilledWeights = Number(start.autoFilledWeights) || 0

    dispatch({
      type: 'REPLACE_ROUTINE',
      days,
      weekIndex: start.weekIndex,
      dayIndex: start.dayIndex,
    })
    void trackRoutineLoad({
      user,
      days,
      source: start.source || 'import',
    })
    setRoutineOpen(false)
    setView('today')
    toast(
      autoFilledWeights > 0
        ? `Rutina cargada. Se completaron automáticamente los pesos de ${autoFilledWeights} ${
            autoFilledWeights === 1 ? 'ejercicio' : 'ejercicios'
          } de tu rutina anterior.`
        : 'Rutina cargada. ¡A entrenar!',
    )
    if (firstRoutine && !hasCompletedTour()) setTourOpen(true)
  }

  function handleCreateManualRoutine() {
    const days = state.plan.weeks[0]?.days ?? []
    const hasDays = days.length > 0
    const firstRoutine =
      !hasDays &&
      state.history.length === 0 &&
      !state.archivedRoutine &&
      (state.routineHistory?.length ?? 0) === 0
    const targetDayId = hasDays
      ? days[Math.min(state.cursor.day, days.length - 1)]?.id ?? days[0].id
      : 'semana-1-dia-1'

    if (!hasDays) {
      const manualDays = [{ name: 'Día 1', exercises: [] }]
      dispatch({
        type: 'REPLACE_ROUTINE',
        days: manualDays,
        weekIndex: 0,
        dayIndex: 0,
      })
      void trackRoutineLoad({ user, days: manualDays, source: 'manual' })
    }

    setRoutineOpen(false)
    setView('plan')

    if (firstRoutine && !hasCompletedTour()) {
      setTourOpen(true)
    } else {
      setPlanEditRequest({ dayId: targetDayId, at: Date.now() })
    }

    toast(
      hasDays
        ? 'Abrimos Plan para que edites tu rutina.'
        : 'Día 1 creado. Agregá tus ejercicios desde Plan.',
    )
  }

  function handleUpdate() {
    if (state.session) {
      toast('Terminá la sesión para aplicar la actualización.')
      return
    }
    updateServiceWorker(true)
  }

  if (authLoading) {
    return (
      <div className="boot-screen">
        <Brand />
        <span className="boot-screen__bar" aria-hidden="true" />
        <p>Conectando tu cuenta…</p>
      </div>
    )
  }

  if (!user && !guest) {
    return <WelcomeScreen />
  }

  return (
    <div className={`shell${navLocked ? ' shell--locked' : ''}`}>
      <a href="#main" className="skip-link">
        Saltar al contenido
      </a>

      {!navLocked && (
        <Sidebar
          view={view}
          onChange={changeView}
          month={state.cursor.month}
          week={state.cursor.week + 1}
          isAdmin={isAdmin}
          adminActive={view === 'admin'}
          onAdmin={toggleAdmin}
        />
      )}

      <div className="shell__content">
        {!workoutOpen && (
          <MobileHeader
            isAdmin={isAdmin}
            adminActive={view === 'admin'}
            onAdmin={toggleAdmin}
            locked={navLocked}
            onSignOut={() => void signOut()}
          />
        )}

        {(startupNotice || storageError) && !workoutOpen && (
          <div className="app-banner" role="alert">
            <TriangleAlert size={19} aria-hidden="true" />
            <div>
              <p>{startupNotice || storageError}</p>
              {startupNotice && (
                <button type="button" className="text-button" onClick={dismissStartupNotice}>
                  Entendido
                </button>
              )}
            </div>
          </div>
        )}

        <main
          id="main"
          className={`view view--${activeView}${
            navLocked ? ' view--locked' : ''
          }${showSessionBar ? ' has-session-bar' : ''}`}
        >
          {activeView === 'today' && (
            <TodayScreen
              onStart={handleStart}
              onOpenRoutine={() => setRoutineOpen(true)}
              onCreateManual={handleCreateManualRoutine}
              showInstallBanner={showInstallBanner}
              onInstallApp={handleOpenInstallSection}
              onDismissInstallBanner={handleDismissInstallBanner}
            />
          )}
          {activeView === 'resumen' && <ResumenScreen />}
          {activeView === 'plan' && (
            <PlanScreen
              onOpenSession={() => setWorkoutOpen(true)}
              onOpenRoutine={() => setRoutineOpen(true)}
              onCreateManual={handleCreateManualRoutine}
              editDayRequest={planEditRequest}
              onEditRequestHandled={() => setPlanEditRequest(null)}
            />
          )}
          {activeView === 'backup' && (
            <BackupScreen
              install={install}
              onCreateManual={handleCreateManualRoutine}
              scrollToInstall={installFocus}
            />
          )}
          {activeView === 'admin' && isAdmin && <AdminPanel />}
        </main>

        {showSessionBar && (
          <ActiveSessionBar
            session={state.session}
            onOpen={() => setWorkoutOpen(true)}
          />
        )}

        {!workoutOpen && !navLocked && (
          <BottomNav view={view} onChange={changeView} />
        )}
      </div>

      {workoutOpen && state.session && (
        <WorkoutScreen
          onClose={() => setWorkoutOpen(false)}
          onFinish={handleFinish}
          onDiscard={handleDiscard}
        />
      )}

      {summary && (
        <SummarySheet
          summary={summary}
          onClose={() => {
            setSummary(null)
            setView('today')
          }}
        />
      )}

      {routineOpen && (
        <ImportRoutineModal
          onClose={() => setRoutineOpen(false)}
          onConfirm={handleImportRoutine}
          onCreateManual={handleCreateManualRoutine}
        />
      )}

      {tourOpen && (
        <OnboardingTourModal open onClose={() => setTourOpen(false)} />
      )}

      {cycleWarningOpen && (
        <CyclePendingWarningModal
          open
          onLoadNew={handleWarningLoadNew}
          onKeepOld={handleWarningKeepOld}
        />
      )}

      {state.cycleCompletedPrompt &&
        !state.cycleCompletedPrompt.dismissed &&
        !summary &&
        !workoutOpen &&
        !routineOpen && (
          <CycleCompletedModal
            prompt={state.cycleCompletedPrompt}
            onContinue={handleContinueCycle}
            onNewRoutine={handleNewCycle}
            onLater={handleDeferCycle}
          />
        )}

      {needRefresh && !updateDismissed && !workoutOpen && (
        <div className="update-banner" role="status">
          <RefreshCw size={17} aria-hidden="true" />
          <p>Hay una versión nueva de CARGA.</p>
          <button type="button" className="text-button" onClick={handleUpdate}>
            Actualizar
          </button>
          <button
            type="button"
            className="icon-button icon-button--small"
            onClick={() => setUpdateDismissed(true)}
            aria-label="Cerrar aviso de actualización"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  )
}
