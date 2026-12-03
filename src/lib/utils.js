export function uid(prefix = 'id') {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

export function slugify(value = '') {
  const slug = String(value)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)

  return slug || 'ejercicio'
}

export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value))
}

export function roundTo(value, decimals = 2) {
  const factor = 10 ** decimals
  return Math.round(value * factor) / factor
}

export function roundToHalf(value) {
  return Math.round(value * 2) / 2
}

export function isFiniteNumber(value) {
  return typeof value === 'number' && Number.isFinite(value)
}

export function parseWeightInput(value) {
  if (typeof value === 'number') return value
  const normalized = String(value ?? '')
    .trim()
    .replace(/kg/gi, '')
    .replace(',', '.')
  if (!normalized) return null
  if (!/^\d*\.?\d+$/.test(normalized)) return null
  const parsed = Number(normalized)
  return Number.isFinite(parsed) ? parsed : null
}

export function capitalize(value = '') {
  return value.charAt(0).toUpperCase() + value.slice(1)
}

export function titleParts(title = '') {
  const parts = String(title)
    .split(/\s+(?:y|e)\s+/i)
    .map((part) => part.trim())
    .filter(Boolean)
  return parts.length ? parts : ['Entrenamiento']
}

export function totalSets(day) {
  return (day?.exercises ?? []).reduce((sum, exercise) => sum + Number(exercise.sets || 0), 0)
}

export function isStandalone() {
  if (typeof window === 'undefined') return false
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    window.navigator.standalone === true
  )
}

export function isIOS() {
  if (typeof navigator === 'undefined') return false
  return /iphone|ipad|ipod/i.test(navigator.userAgent)
}

export function haptic(pattern = 12) {
  try {
    navigator.vibrate?.(pattern)
  } catch {
    // El dispositivo puede no soportar vibración.
  }
}
