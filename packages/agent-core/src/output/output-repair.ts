/**
 * Model output repair and JSON extraction.
 * Strategy: extract the first JSON object from the raw model text, parse it,
 * then validate with Zod. If validation fails, exactly one repair attempt is
 * made (re-asking the model with the validation error). A failure after that
 * is a `not_analyzed` — never a fabricated safe result.
 */

/**
 * Extract the first JSON object (or array) from raw model output, tolerating
 * markdown fences and surrounding prose.
 */
export function extractFirstJsonObject(raw: string): unknown {
  const trimmed = raw.trim()
  // Strip markdown code fences first.
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/)
  const candidate = fenced ? (fenced[1] ?? '') : trimmed
  const start = candidate.search(/[[{]/)
  if (start === -1) throw new Error('no JSON object found in model output')
  // Walk braces to find the matching close.
  const open = candidate[start]
  const close = open === '[' ? ']' : '}'
  let depth = 0
  let inString = false
  let escaped = false
  for (let i = start; i < candidate.length; i++) {
    const ch = candidate[i]
    if (inString) {
      if (escaped) escaped = false
      else if (ch === '\\') escaped = true
      else if (ch === '"') inString = false
      continue
    }
    if (ch === '"') inString = true
    else if (ch === open) depth++
    else if (ch === close) {
      depth--
      if (depth === 0) {
        const slice = candidate.slice(start, i + 1)
        return JSON.parse(slice)
      }
    }
  }
  throw new Error('unterminated JSON object in model output')
}

/** One-shot repair: re-ask the model with a concise validation-error message. */
export interface RepairResult<T> {
  ok: true
  value: T
}

/**
 * Run a parse+validate step with at most one repair attempt.
 * `validate` throws on failure; on the first failure we call `repair(validationError)`
 * and validate again. If that fails, `validate`'s error propagates.
 */
export async function parseWithRepair<T>(
  raw: string,
  validate: (obj: unknown) => T,
  repair: (errorMessage: string) => Promise<string>
): Promise<T> {
  try {
    const obj = extractFirstJsonObject(raw)
    return validate(obj)
  } catch (firstErr) {
    const msg = firstErr instanceof Error ? firstErr.message : String(firstErr)
    const repairedRaw = await repair(msg)
    const obj2 = extractFirstJsonObject(repairedRaw)
    return validate(obj2)
  }
}
