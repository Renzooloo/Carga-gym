function stripCodeFence(text) {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i)
  return fenced ? fenced[1].trim() : text
}

function slicePayload(text) {
  const objectStart = text.indexOf('{')
  const objectEnd = text.lastIndexOf('}')
  if (objectStart >= 0 && objectEnd > objectStart) {
    return text.slice(objectStart, objectEnd + 1)
  }

  const arrayStart = text.indexOf('[')
  const arrayEnd = text.lastIndexOf(']')
  if (arrayStart >= 0 && arrayEnd > arrayStart) {
    return text.slice(arrayStart, arrayEnd + 1)
  }

  return null
}

function nextNonSpace(text, from) {
  for (let index = from; index < text.length; index += 1) {
    if (!/\s/.test(text[index])) return text[index]
  }
  return ''
}

// Repara los errores más comunes de las IA sin tocar los valores válidos:
// comillas dobles sin escapar dentro de un texto y saltos de línea reales.
function repairJsonText(text) {
  let repaired = ''
  let inString = false
  let escaped = false

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index]

    if (!inString) {
      repaired += char
      if (char === '"') inString = true
      escaped = false
      continue
    }

    if (escaped) {
      repaired += char
      escaped = false
      continue
    }

    if (char === '\\') {
      repaired += char
      escaped = true
      continue
    }

    if (char === '\n') {
      repaired += '\\n'
      continue
    }

    if (char === '\r') continue

    if (char === '"') {
      const next = nextNonSpace(text, index + 1)
      if (next === ',' || next === '}' || next === ']' || next === ':') {
        repaired += char
        inString = false
      } else {
        repaired += '\\"'
      }
      continue
    }

    repaired += char
  }

  return repaired
}

function normalizePunctuation(text) {
  return text
    .replace(/[“”„‟]/g, '"')
    .replace(/[‘’‚‛]/g, "'")
    .replace(/\u00a0/g, ' ')
    .replace(/,\s*([}\]])/g, '$1')
}

export const MAX_ROUTINE_TEXT_LENGTH = 50000

function normalizeWeight(value) {
  if (value === null || value === undefined || value === '') return 0

  const source =
    typeof value === 'number' ? value : String(value).trim().replace(',', '.')
  if (source === '') return 0

  const parsed = Number(source)
  if (Number.isFinite(parsed) && parsed >= 0) return Math.min(500, parsed)

  const match = String(source).match(/\d+(?:\.\d+)?/)
  if (!match) return 0
  const fallback = Number(match[0])
  return Number.isFinite(fallback) && fallback >= 0
    ? Math.min(500, fallback)
    : 0
}

function resolveExerciseWeight(exercise) {
  const candidates = [exercise?.peso, exercise?.weight, exercise?.kg]
  for (const candidate of candidates) {
    if (candidate === null || candidate === undefined || candidate === '') {
      continue
    }
    return normalizeWeight(candidate)
  }
  return 0
}

function normalizeRoutineWeights(payload) {
  const days = Array.isArray(payload)
    ? payload
    : Array.isArray(payload?.days)
      ? payload.days
      : Array.isArray(payload?.routine?.days)
        ? payload.routine.days
        : Array.isArray(payload?.rutina?.days)
          ? payload.rutina.days
          : null

  if (!Array.isArray(days)) return payload

  days.forEach((day) => {
    const exercises =
      Array.isArray(day?.exercises) && day.exercises.length
        ? day.exercises
        : day?.ejercicios
    if (!Array.isArray(exercises)) return

    exercises.forEach((exercise) => {
      if (!exercise || typeof exercise !== 'object') return

      // "weight" siempre queda como número: ausente, null o vacío → 0.
      exercise.weight = normalizeWeight(exercise.weight)

      // Si la IA usó otros alias válidos, también los dejamos numéricos
      // para que el importador no pierda el peso real.
      const resolved = resolveExerciseWeight(exercise)
      if ('peso' in exercise) exercise.peso = resolved
      if ('kg' in exercise) exercise.kg = resolved
    })
  })

  return payload
}

export function sanitizeAndParseRoutineJson(rawText) {
  const text = String(rawText ?? '').trim()
  if (!text) throw new Error('Pegá primero la respuesta de la IA.')
  if (text.length > MAX_ROUTINE_TEXT_LENGTH) {
    throw new Error(
      `El texto supera el máximo de ${MAX_ROUTINE_TEXT_LENGTH} caracteres. Pegá solo la respuesta de la IA.`,
    )
  }

  const candidate = slicePayload(stripCodeFence(text))
  if (!candidate) {
    throw new Error(
      'No encontramos un JSON. La respuesta debe incluir {"days":[...]}.',
    )
  }

  try {
    return normalizeRoutineWeights(JSON.parse(candidate))
  } catch {
    // Segundo intento: tolera comillas tipográficas, comas finales,
    // comillas dobles dentro de textos y saltos de línea sin escapar.
    try {
      return normalizeRoutineWeights(
        JSON.parse(repairJsonText(normalizePunctuation(candidate))),
      )
    } catch {
      throw new Error(
        'No pudimos leer el JSON. Copiá la respuesta completa de la IA y probá otra vez.',
      )
    }
  }
}

// Alias compatible con los importadores existentes.
export const extractJsonPayload = sanitizeAndParseRoutineJson
