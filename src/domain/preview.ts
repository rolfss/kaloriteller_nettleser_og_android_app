import type { CalorieDefinition, Entry } from './models'
import { parseEntryInput } from './parser'
import { calculateCalories, calorieRate, matchDefinition } from './rules'

export type EntryPreview =
  | {
      status: 'matched'
      calories: number
      quantity: number
      rate: number
      basisLabel: string
      definitionName: string
    }
  | { status: 'unknown'; label: string }
  | { status: 'ambiguous' }

export function previewEntryInput(
  rawValue: string,
  definitions: CalorieDefinition[],
): EntryPreview | null {
  const trimmed = rawValue.trim()
  if (!trimmed) return null

  try {
    const parsed = parseEntryInput(trimmed)
    const match = matchDefinition(parsed, definitions)
    if (match.status === 'matched') {
      const rate = calorieRate(match.definition)
      const calories = calculateCalories(parsed.quantity, rate)
      const basisLabel =
        match.definition.kind === 'measured'
          ? match.definition.measure === 'gram'
            ? 'gram'
            : 'dl'
          : match.definition.canonicalLabel
      const definitionName =
        match.definition.kind === 'measured'
          ? match.definition.itemName
          : match.definition.canonicalLabel
      return {
        status: 'matched',
        calories,
        quantity: parsed.quantity,
        rate,
        basisLabel,
        definitionName,
      }
    }
    if (match.status === 'ambiguous') return { status: 'ambiguous' }
    return {
      status: 'unknown',
      label: parsed.kind === 'measured' ? parsed.itemName : parsed.customLabel,
    }
  } catch {
    return null
  }
}

export function buildQuickPicks(
  definitions: CalorieDefinition[],
  entries: Entry[],
  limit = 4,
): string[] {
  if (definitions.length === 0 || limit <= 0) return []
  const byId = new Map(definitions.map((definition) => [definition.id, definition]))
  const picks: string[] = []
  const seenDefinitions = new Set<string>()
  const sortedEntries = [...entries].sort((left, right) =>
    right.updatedAt.localeCompare(left.updatedAt),
  )

  for (const entry of sortedEntries) {
    if (seenDefinitions.has(entry.definitionId)) continue
    if (!byId.has(entry.definitionId)) continue
    seenDefinitions.add(entry.definitionId)
    picks.push(entry.rawText)
    if (picks.length >= limit) return picks
  }

  const remaining = definitions
    .filter((definition) => !seenDefinitions.has(definition.id))
    .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt))

  for (const definition of remaining) {
    const label =
      definition.kind === 'measured'
        ? `1 ${definition.measure === 'gram' ? 'g' : 'dl'} ${definition.itemName}`
        : `1 ${definition.canonicalLabel}`
    picks.push(label)
    if (picks.length >= limit) break
  }

  return picks
}
