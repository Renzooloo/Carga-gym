import { capitalize } from './utils.js'

const numberFormatter = new Intl.NumberFormat('es-AR', {
  maximumFractionDigits: 2,
})

const longDateFormatter = new Intl.DateTimeFormat('es-AR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
})

const shortDateFormatter = new Intl.DateTimeFormat('es-AR', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
})

const dateTimeFormatter = new Intl.DateTimeFormat('es-AR', {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
})

const relativeFormatter = new Intl.RelativeTimeFormat('es-AR', { numeric: 'auto' })

export function formatNumber(value) {
  return numberFormatter.format(Number(value) || 0)
}

export function formatWeight(value) {
  const weight = Number(value) || 0
  return weight === 0 ? '—' : `${formatNumber(weight)} kg`
}

export function weightParts(value) {
  const weight = Number(value) || 0
  return weight === 0
    ? { number: '—', unit: '' }
    : { number: formatNumber(weight), unit: 'kg' }
}

export function formatClock(ms) {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000))
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60
  const two = (n) => String(n).padStart(2, '0')

  return hours > 0 ? `${hours}:${two(minutes)}:${two(seconds)}` : `${two(minutes)}:${two(seconds)}`
}

export function formatDuration(ms) {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000))
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)

  if (hours > 0) return `${hours} h ${minutes ? `${minutes} min` : ''}`.trim()
  if (minutes > 0) return `${minutes} min`
  return `${totalSeconds} s`
}

export function dateValue(value) {
  if (value === null || value === undefined || value === '') return 0
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0
  const parsed = Date.parse(String(value))
  return Number.isFinite(parsed) ? parsed : 0
}

export function isValidDate(value) {
  return dateValue(value) > 0
}

export function formatLongDate(date = new Date()) {
  return capitalize(longDateFormatter.format(date))
}

export function formatShortDate(value) {
  const timestamp = dateValue(value)
  if (!timestamp) return ''
  return capitalize(shortDateFormatter.format(new Date(timestamp)))
}

export function formatDateTime(value) {
  const timestamp = dateValue(value)
  if (!timestamp) return ''
  return dateTimeFormatter.format(new Date(timestamp))
}

export function formatRelative(value) {
  const then = dateValue(value)
  if (!then) return ''
  const now = Date.now()
  const diffSeconds = Math.round((then - now) / 1000)
  const abs = Math.abs(diffSeconds)

  if (abs < 45) return 'recién'
  if (abs < 3600) return relativeFormatter.format(Math.round(diffSeconds / 60), 'minute')
  if (abs < 86400) return relativeFormatter.format(Math.round(diffSeconds / 3600), 'hour')
  if (abs < 2592000) return relativeFormatter.format(Math.round(diffSeconds / 86400), 'day')
  return relativeFormatter.format(Math.round(diffSeconds / 2592000), 'month')
}

export function formatEditableWeight(value) {
  return formatNumber(Number(value) || 0)
}

export function formatDateStamp(date = new Date()) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}
