import { normalizeState } from './schema.js'
import { createSeedPlan, SEED_VERSION } from '../data/seed.js'

export const STORAGE_KEY = 'carga:state:v1'
const SAVED_AT_KEY = 'carga:saved-at:v1'
const CORRUPT_KEY = 'carga:corrupt:v1'

function storageAvailable() {
  try {
    const probe = '__carga_probe__'
    window.localStorage.setItem(probe, '1')
    window.localStorage.removeItem(probe)
    return true
  } catch {
    return false
  }
}

function migrateSeed(state) {
  if (state.meta.seedVersion >= SEED_VERSION) return state

  // Aplica la rutina definitiva sin pedirle al usuario que borre nada:
  // conserva pesos, historial y posición del ciclo.
  return normalizeState(
    {
      ...state,
      plan: createSeedPlan(),
      session: null,
      meta: { ...state.meta, seedVersion: SEED_VERSION },
    },
    { allowSession: false },
  )
}

export function loadState(fallbackStateFactory) {
  if (!storageAvailable()) {
    return {
      state: fallbackStateFactory(),
      firstRun: true,
      recovered: false,
      error: 'Este navegador no permite guardar datos de forma local.',
    }
  }

  const raw = window.localStorage.getItem(STORAGE_KEY)
  if (!raw) {
    return { state: fallbackStateFactory(), firstRun: true, recovered: false, error: null }
  }

  try {
    const loaded = normalizeState(JSON.parse(raw), { allowSession: true })
    const state = migrateSeed(loaded)
    return {
      state,
      firstRun: false,
      recovered: false,
      migrated: state !== loaded,
      error: null,
    }
  } catch (error) {
    try {
      window.localStorage.setItem(
        `${CORRUPT_KEY}:${Date.now()}`,
        raw,
      )
    } catch {
      // Si no entra la copia, al menos no pisamos el original hasta el próximo guardado.
    }

    return {
      state: fallbackStateFactory(),
      firstRun: false,
      recovered: true,
      error: error instanceof Error ? error.message : 'Los datos guardados no se pudieron leer.',
    }
  }
}

export function saveState(state) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    window.localStorage.setItem(SAVED_AT_KEY, String(Date.now()))
    return { ok: true, error: null }
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : 'No se pudo guardar en el almacenamiento del navegador.',
    }
  }
}

export function getLastSavedAt() {
  const raw = Number(window.localStorage.getItem(SAVED_AT_KEY))
  return Number.isFinite(raw) && raw > 0 ? raw : null
}

export async function requestPersistentStorage() {
  try {
    if (!navigator.storage?.persist) return false
    return await navigator.storage.persist()
  } catch {
    return false
  }
}

export async function isStoragePersisted() {
  try {
    return Boolean(await navigator.storage?.persisted?.())
  } catch {
    return false
  }
}
