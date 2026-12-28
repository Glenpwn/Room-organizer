import { describe, expect, it } from 'vitest'
import { applyDrawerLayout, generateDrawers, guessGrid } from '../src/shared/drawers'
import { parseDrawerAnalysis, parseItemAnalysis } from '../src/shared/ai'
import { createEmptyState } from '../src/shared/emptyState'
import { searchAll } from '../src/shared/search'
import { acceptSuggestion, addItemFromPhoto, addOrganizer, completeOrganizeTask } from '../src/shared/state'

describe('drawer mapping and search', () => {
  it('auto-generates numbered drawers and a rows by columns grid', () => {
    const drawers = generateDrawers(6, { rows: 2, cols: 3 })
    expect(drawers).toHaveLength(6)
    expect(drawers[0]).toMatchObject({ number: 1, name: 'Drawer 1', row: 1, col: 1 })
    expect(drawers[5]).toMatchObject({ number: 6, row: 2, col: 3 })
    expect(guessGrid(6)).toEqual({ rows: 2, cols: 3 })
  })

  it('parses optional AI helper JSON without requiring a key for the offline path', () => {
    expect(parseDrawerAnalysis('{"drawerCount":8,"rows":2,"cols":4,"notes":"parts case"}')?.drawerCount).toBe(8)
    expect(parseItemAnalysis('{"name":"SATA cables","categoryHint":"Data/USB/SATA Cords","notes":""}')?.name).toBe(
      'SATA cables'
    )
  })

  it('finds a stored item by name and reports the drawer number', () => {
    let state = addOrganizer(createEmptyState(), { name: 'Fastener Case', drawerCount: 4, zone: 'Test Bench' })
    state = {
      ...state,
      organizers: [applyDrawerLayout(state.organizers[0], 4, 2, 2)]
    }
    state = addItemFromPhoto(state, { name: 'M.2 screws', photoPath: 'item.jpg' })
    state = acceptSuggestion(state, state.items[0].id)
    state = completeOrganizeTask(state, state.tasks[0].id)
    const hits = searchAll(state, 'm.2')
    expect(hits[0].kind).toBe('item')
    expect(hits[0].drawerNumber).toBeGreaterThan(0)
    expect(hits[0].itemPhotoPath).toBe('item.jpg')
    expect(hits[0].organizerName).toBe('Fastener Case')
    expect(hits[0].subtitle).toMatch(/^In /)
  })

  it('labels accepted but not yet put-away items as queued', () => {
    let state = addOrganizer(createEmptyState(), { name: 'Fastener Case', drawerCount: 4, zone: 'Test Bench' })
    state = addItemFromPhoto(state, { name: 'M.2 screws', photoPath: 'item.jpg' })
    state = acceptSuggestion(state, state.items[0].id)
    const hits = searchAll(state, 'm.2')
    expect(hits[0].subtitle).toMatch(/^Queued for /)
  })
})
