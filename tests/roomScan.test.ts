import { describe, expect, it } from 'vitest'
import { parseRoomScanHttpResponse, parseRoomScanItems, summarizeStorageForScan } from '../src/shared/ai'
import { createEmptyState } from '../src/shared/emptyState'
import { reconcileRoomScanPlacement, resolveStorageHint } from '../src/shared/roomScan'
import { addManualItem, loadStarter } from '../src/shared/state'

function chatResponse(content: string) {
  return { choices: [{ message: { content } }] }
}

describe('room-scan vision response parser', () => {
  it('parses multiple spotted items including seenInRoom', () => {
    const items = parseRoomScanHttpResponse(
      chatResponse(
        JSON.stringify({
          items: [
            {
              name: 'SATA III Data Cable',
              description: 'Connects a 2.5 inch SSD to a motherboard SATA port.',
              seenInRoom: 'tangled under monitor',
              category: 'Data/USB/SATA Cords',
              usageFrequency: 'occasional',
              quantity: 2,
              suggestedBin: 'Cable Tote',
              suggestedDrawer: 'SATA & Data'
            },
            {
              name: 'Zip Ties',
              description: 'Plastic ties used to bundle cables.',
              seenInRoom: 'front-left of desk',
              category: 'Wire Management & Ties',
              usageFrequency: 'daily-bench',
              quantity: 1
            }
          ]
        })
      )
    )
    expect(items).toHaveLength(2)
    expect(items[0].seenInRoom).toBe('tangled under monitor')
    expect(items[0].suggestedBin).toBe('Cable Tote')
    expect(items[1].name).toBe('Zip Ties')
  })

  it('returns an empty list for unknown or malformed outputs', () => {
    expect(parseRoomScanItems('not json')).toEqual([])
    expect(parseRoomScanHttpResponse({ choices: [{ message: { content: '{"items":[{}]}' } }] })).toEqual([])
    expect(parseRoomScanHttpResponse(null)).toEqual([])
  })
})

describe('room-scan bin and drawer reconciliation', () => {
  it('resolves a valid model hint and falls back to the local engine for invalid hints', () => {
    let state = loadStarter(createEmptyState())
    state = addManualItem(state, {
      name: 'SATA III Data Cable',
      seenInRoom: 'tangled under monitor',
      photoPath: 'room.jpg'
    })
    const item = state.items[0]
    const valid = resolveStorageHint(state.organizers, 'Cable Tote', 'SATA')
    expect(valid?.organizer.name).toBe('Cable Tote')
    expect(valid?.compartmentId).toBeTruthy()

    const agreed = reconcileRoomScanPlacement(
      {
        name: item.name,
        identification: '',
        description: '',
        seenInRoom: item.seenInRoom,
        category: item.category,
        usage: item.usage,
        quantity: 1,
        suggestedBin: 'Cable Tote',
        suggestedDrawer: 'SATA & Data'
      },
      item,
      state.organizers,
      state.rules
    )
    expect(agreed.feedback.organizer?.name).toBe('Cable Tote')
    expect(agreed.feedback.suggestion?.compartmentId).toBeTruthy()

    const invalid = reconcileRoomScanPlacement(
      {
        name: item.name,
        identification: '',
        description: '',
        seenInRoom: item.seenInRoom,
        category: item.category,
        usage: item.usage,
        quantity: 1,
        suggestedBin: 'Imaginary Drawer From The Moon',
        suggestedDrawer: 'Nope'
      },
      item,
      state.organizers,
      state.rules
    )
    expect(invalid.usedModelHint).toBe(false)
    expect(invalid.feedback.organizer?.name).toBe('Cable Tote')
    expect(state.organizers.some((organizer) => organizer.id === invalid.feedback.suggestion?.organizerId)).toBe(true)
  })

  it('summarizes configured bins for the room-scan prompt', () => {
    const state = loadStarter(createEmptyState())
    const summary = summarizeStorageForScan(state.organizers)
    expect(summary).toMatch(/Cable Tote/)
    expect(summary).toMatch(/Drawer/)
  })
})
