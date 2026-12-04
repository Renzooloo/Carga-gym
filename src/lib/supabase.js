import { createClient } from '@supabase/supabase-js'

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY

export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY)

export const supabase = isSupabaseConfigured
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null

export const USER_DATA_TABLE = 'user_data'
export const APP_EVENTS_TABLE = 'app_events'

const VISIT_SESSION_KEY = 'carga:visit-session:v1'
const DEVICE_ID_KEY = 'carga_device_id'
const LAST_PING_KEY = 'carga_last_ping'
const LAST_ACCOUNT_KEY = 'carga_last_account'
const PING_INTERVAL = 12 * 60 * 60 * 1000

function createDeviceId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `device-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 10)}`
}

function readDeviceId() {
  try {
    const stored = window.localStorage.getItem(DEVICE_ID_KEY)
    if (stored) return stored
    const created = createDeviceId()
    window.localStorage.setItem(DEVICE_ID_KEY, created)
    return created
  } catch {
    return createDeviceId()
  }
}

// Registra el dispositivo como máximo cada 12 horas. Si el usuario pasa de
// invitado a una cuenta, se envía el ping inmediatamente.
export async function pingAnonymousDevice(hasAccount = false) {
  if (!supabase) return { ok: false, skipped: true }
  if (typeof window === 'undefined') return { ok: false, skipped: true }

  try {
    const deviceId = readDeviceId()
    const now = Date.now()
    const lastPing = Number(window.localStorage.getItem(LAST_PING_KEY)) || 0
    const previousAccount = window.localStorage.getItem(LAST_ACCOUNT_KEY)
    const becameAccount = Boolean(hasAccount) && previousAccount === '0'

    window.localStorage.setItem(LAST_ACCOUNT_KEY, hasAccount ? '1' : '0')

    if (!becameAccount && now - lastPing < PING_INTERVAL) {
      return { ok: false, skipped: true }
    }

    window.localStorage.setItem(LAST_PING_KEY, String(now))
    const { error } = await supabase.rpc('ping_device', {
      p_device_id: deviceId,
      p_has_account: Boolean(hasAccount),
    })
    if (error) throw error

    return { ok: true }
  } catch {
    // El contador nunca debe interrumpir el uso normal de la app.
    return { ok: false, error: true }
  }
}

function userDisplayName(user) {
  return (
    user?.user_metadata?.full_name ||
    user?.user_metadata?.name ||
    user?.name ||
    user?.email?.split('@')[0] ||
    ''
  )
}

export async function logAppEvent({
  eventType,
  user = null,
  detail = '',
  metadata = null,
}) {
  if (!supabase || typeof window === 'undefined') {
    return { ok: false, skipped: true }
  }

  try {
    const { error } = await supabase.from(APP_EVENTS_TABLE).insert({
      event_type: String(eventType ?? '').trim().slice(0, 60),
      user_id: user?.id ?? null,
      user_name: userDisplayName(user).slice(0, 120),
      user_email: String(user?.email ?? '').trim().slice(0, 160),
      device_id: readDeviceId(),
      detail: String(detail ?? '').trim().slice(0, 240),
      metadata: metadata ?? null,
      created_at: new Date().toISOString(),
    })

    if (error) throw error
    return { ok: true }
  } catch {
    // La analítica nunca debe interrumpir el uso normal de la app.
    return { ok: false, error: true }
  }
}

// Registra un ingreso por pestaña. Si primero entra como visitante y después
// inicia sesión, el cambio de identidad genera un nuevo evento identificado.
export async function trackAppEntry({ user = null } = {}) {
  if (typeof window === 'undefined') return { ok: false, skipped: true }

  const identity = user?.id ? `user:${user.id}` : 'guest'
  let stored = null

  try {
    stored = JSON.parse(window.sessionStorage.getItem(VISIT_SESSION_KEY) ?? 'null')
  } catch {
    stored = null
  }

  if (stored?.identity === identity) return { ok: false, skipped: true }

  const result = await logAppEvent({
    eventType: 'visit',
    user,
    detail: user?.id ? 'Ingreso con cuenta' : 'Ingreso como visitante',
  })

  try {
    window.sessionStorage.setItem(
      VISIT_SESSION_KEY,
      JSON.stringify({ identity, at: Date.now(), synced: result.ok }),
    )
  } catch {
    // Si sessionStorage falla, el ingreso ya se intentó registrar igual.
  }

  return result
}

export async function trackRoutineLoad({
  user = null,
  days = [],
  source = 'import',
  name = '',
} = {}) {
  const list = Array.isArray(days) ? days : []
  const dayCount = list.length
  const exerciseCount = list.reduce(
    (sum, day) =>
      sum + (Array.isArray(day?.exercises) ? day.exercises.length : 0),
    0,
  )
  const routineName =
    String(name ?? '').trim() ||
    String(list[0]?.title ?? list[0]?.name ?? '').trim() ||
    `Rutina de ${dayCount} ${dayCount === 1 ? 'día' : 'días'}`

  const sourceLabel =
    {
      ai: 'Importada con IA',
      excel: 'Importada desde Excel/CSV',
      backup: 'Cargada desde respaldo',
      restore: 'Restaurada del historial',
      manual: 'Creada manualmente',
      import: 'Importada',
    }[source] ?? 'Cargada'

  return logAppEvent({
    eventType: 'routine_loaded',
    user,
    detail: `${sourceLabel} · ${routineName} · ${dayCount} ${
      dayCount === 1 ? 'día' : 'días'
    } · ${exerciseCount} ${exerciseCount === 1 ? 'ejercicio' : 'ejercicios'}`,
    metadata: {
      source,
      routine_name: routineName.slice(0, 120),
      day_count: dayCount,
      exercise_count: exerciseCount,
    },
  })
}

export function getOAuthRedirectUrl() {
  if (typeof window === 'undefined') return undefined
  return `${window.location.origin}${window.location.pathname}`
}

export async function signInWithGoogle() {
  if (!supabase) {
    throw new Error(
      'Supabase no está configurado. Agregá VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY para activar la cuenta.',
    )
  }

  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: getOAuthRedirectUrl(),
    },
  })

  if (error) throw error
}

export async function signOut() {
  if (!supabase) return
  const { error } = await supabase.auth.signOut()
  if (error) throw error
}

export async function fetchUserData(userId) {
  if (!supabase || !userId) return null

  const { data, error } = await supabase
    .from(USER_DATA_TABLE)
    .select('payload, updated_at')
    .eq('user_id', userId)
    .maybeSingle()

  if (error) throw error
  return data ?? null
}

export async function uploadUserData(userId, payload) {
  if (!supabase || !userId) {
    throw new Error('No hay una cuenta conectada.')
  }

  const { error } = await supabase
    .from(USER_DATA_TABLE)
    .upsert(
      {
        user_id: userId,
        payload,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' },
    )

  if (error) throw error
}
