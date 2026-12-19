import { describe, expect, it } from 'vitest'
import type { CalorieDefinition, Entry } from './models'
import { buildQuickPicks, previewEntryInput } from './preview'

const tran: CalorieDefinition = {
  id: 'def-tran',
  kind: 'measured',
  itemName: 'tran',
  normalizedItemName: 'tran',
  measure: 'gram',
  caloriesPerBaseUnit: 9,
  createdAt: '2026-08-12T08:00:00.000Z',
  updatedAt: '2026-08-12T08:00:00.000Z',
}

const flaske: CalorieDefinition = {
  id: 'def-flaske',
  kind: 'custom-count',
  canonicalLabel: 'flaske',
  normalizedCanonicalLabel: 'flaske',
  aliases: ['flasker'],
  normalizedAliases: ['flasker'],
  caloriesPerUnit: 150,
  createdAt: '2026-08-12T09:00:00.000Z',
  updatedAt: '2026-08-12T09:00:00.000Z',
}

describe('deterministic entry preview', () => {
  it('calculates exact kcal for known measured and custom definitions without guessing', () => {
    expect(previewEntryInput('15 g tran', [tran, flaske])).toEqual({
      status: 'matched',
      calories: 135,
      quantity: 15,
      rate: 9,
      basisLabel: 'gram',
      definitionName: 'tran',
    })
    expect(previewEntryInput('3 flasker', [tran, flaske])).toEqual({
      status: 'matched',
      calories: 450,
      quantity: 3,
      rate: 150,
      basisLabel: 'flaske',
      definitionName: 'flaske',
    })
  })

  it('flags unknown valid entries without estimating calories', () => {
    expect(previewEntryInput('200 g eple', [tran])).toEqual({
      status: 'unknown',
      label: 'eple',
    })
  })

  it('returns null for incomplete or empty drafts while typing', () => {
    expect(previewEntryInput('', [tran])).toBeNull()
    expect(previewEntryInput('15', [tran])).toBeNull()
  })

  it('builds quick picks from recent entries first and existing definitions without inventing portions', () => {
    const entries: Entry[] = [
      {
        id: 'e1',
        dayId: 'd1',
        rawText: '15 g tran',
        quantity: 15,
        kind: 'measured',
        definitionId: 'def-tran',
        itemName: 'tran',
        normalizedItemName: 'tran',
        standardMeasure: 'gram',
        caloriesPerBaseUnitSnapshot: 9,
        calculatedCalories: 135,
        createdAt: '2026-08-12T08:01:00.000Z',
        updatedAt: '2026-08-12T08:01:00.000Z',
      },
    ]
    expect(buildQuickPicks([tran, flaske], entries)).toEqual(['15 g tran', '1 flaske'])
  })
})
