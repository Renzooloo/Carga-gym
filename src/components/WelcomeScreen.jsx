import { useState } from 'react'
import { ArrowRight, CircleAlert, HardDrive } from 'lucide-react'
import { PlateGlyph } from './Brand.jsx'
import { useStore } from '../state/store.jsx'

function GoogleGlyph() {
  return (
    <svg width="19" height="19" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M21.6 12.23c0-.68-.06-1.33-.18-1.96H12v3.7h5.38a4.6 4.6 0 0 1-2 3.02v2.5h3.24c1.9-1.75 2.98-4.33 2.98-7.26Z"
      />
      <path
        fill="#34A853"
        d="M12 22c2.7 0 4.96-.9 6.62-2.42l-3.24-2.5c-.9.6-2.05.96-3.38.96-2.6 0-4.8-1.76-5.59-4.12H3.06v2.58A10 10 0 0 0 12 22Z"
      />
      <path
        fill="#FBBC05"
        d="M6.41 13.92a6 6 0 0 1 0-3.84V7.5H3.06a10 10 0 0 0 0 9l3.35-2.58Z"
      />
      <path
        fill="#EA4335"
        d="M12 5.96c1.47 0 2.79.5 3.83 1.5l2.87-2.87A9.62 9.62 0 0 0 12 2a10 10 0 0 0-8.94 5.5l3.35 2.58C7.2 7.72 9.4 5.96 12 5.96Z"
      />
    </svg>
  )
}

export default function WelcomeScreen() {
  const {
    signInWithGoogle,
    continueAsGuest,
    authError,
    isSupabaseConfigured,
  } = useStore()
  const [busy, setBusy] = useState(false)

  async function handleGoogle() {
    setBusy(true)
    await signInWithGoogle()
    setBusy(false)
  }

  return (
    <div className="welcome">
      <div className="welcome__grain" aria-hidden="true" />

      <header className="welcome__top">
        <span className="welcome__edition">Rutina · Cargas · Progreso</span>
      </header>

      <main className="welcome__hero">
        <div className="welcome__mark">
          <PlateGlyph size={128} />
        </div>
        <h1 className="welcome__title">
          <span>CARGA</span>
        </h1>
        <span className="welcome__kicker">Entrená con datos, no de memoria</span>
        <p className="welcome__subtitle">
          Registrá tus series, controlá tus cargas y medí tu avance.
        </p>

        <div className="welcome__pillars" aria-label="Pilares de CARGA">
          <span>PLAN SEMANAL</span>
          <span className="welcome__pillar-sep" aria-hidden="true" />
          <span>SERIES Y KG</span>
          <span className="welcome__pillar-sep" aria-hidden="true" />
          <span>MODO OFFLINE</span>
        </div>

        <div className="welcome__actions">
          <button
            type="button"
            className="btn btn--yellow btn--block btn--cta"
            onClick={handleGoogle}
            disabled={busy}
          >
            <GoogleGlyph />
            {busy ? 'Abriendo Google…' : 'Continuar con Google'}
            <ArrowRight size={18} aria-hidden="true" />
          </button>

          <button
            type="button"
            className="welcome__guest"
            onClick={continueAsGuest}
          >
            <HardDrive size={16} aria-hidden="true" />
            Usar sin cuenta en este dispositivo
          </button>

          {authError && (
            <p className="welcome__error" role="alert">
              <CircleAlert size={16} aria-hidden="true" />
              {authError}
            </p>
          )}

          {!isSupabaseConfigured && (
            <p className="welcome__hint">
              La nube todavía no está configurada. Podés usar CARGA sin cuenta.
            </p>
          )}
        </div>
      </main>
    </div>
  )
}
