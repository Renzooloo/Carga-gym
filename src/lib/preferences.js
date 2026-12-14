export const THEME_STORAGE_KEY = 'carga:theme:v1'
export const REST_STORAGE_KEY = 'carga:rest-seconds:v1'

export const DEFAULT_THEME = 'clasico'
export const DEFAULT_REST_SECONDS = 90
export const MIN_REST_SECONDS = 10
export const MAX_REST_SECONDS = 600
export const REST_PRESETS = [45, 60, 90, 120, 180]

export const THEMES = [
  {
    id: 'clasico',
    label: 'Clásico',
    description: 'Verde y Crema',
    metaColor: '#14342B',
  },
  {
    id: 'carbon-naranja',
    label: 'Carbón y Naranja',
    description: 'Dos tonos con acento naranja',
    metaColor: '#0D0E10',
  },
]

export function normalizeTheme(value) {
  return value === 'carbon-naranja' ? 'carbon-naranja' : DEFAULT_THEME
}

export function normalizeRestSeconds(value) {
  const parsed = Number(value)
  if (!Number.isFinite(parsed)) return DEFAULT_REST_SECONDS
  return Math.max(
    MIN_REST_SECONDS,
    Math.min(MAX_REST_SECONDS, Math.round(parsed)),
  )
}

export function themeMetaColor(theme) {
  const normalized = normalizeTheme(theme)
  return normalized === 'carbon-naranja' ? '#0D0E10' : '#14342B'
}

export function applyTheme(theme) {
  const normalized = normalizeTheme(theme)
  if (typeof document === 'undefined') return normalized
  document.documentElement.dataset.theme = normalized
  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) meta.setAttribute('content', themeMetaColor(normalized))
  return normalized
}

export function readStoredTheme() {
  try {
    return normalizeTheme(window.localStorage.getItem(THEME_STORAGE_KEY))
  } catch {
    return DEFAULT_THEME
  }
}

export function applyStoredTheme() {
  return applyTheme(readStoredTheme())
}

export function writeStoredTheme(theme) {
  const normalized = normalizeTheme(theme)
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, normalized)
  } catch {
    // El tema igual queda activo durante esta sesión.
  }
  return normalized
}

export function readStoredRestSeconds() {
  try {
    const raw = window.localStorage.getItem(REST_STORAGE_KEY)
    if (raw === null) return DEFAULT_REST_SECONDS
    return normalizeRestSeconds(raw)
  } catch {
    return DEFAULT_REST_SECONDS
  }
}

export function writeStoredRestSeconds(seconds) {
  const normalized = normalizeRestSeconds(seconds)
  try {
    window.localStorage.setItem(REST_STORAGE_KEY, String(normalized))
  } catch {
    // Se mantiene el valor en memoria durante esta sesión.
  }
  return normalized
}
