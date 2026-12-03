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
