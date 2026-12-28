import fs from 'fs'
import os from 'os'
import path from 'path'
import { afterEach, describe, expect, it } from 'vitest'
import { createEmptyState } from '../src/shared/emptyState'
import { loadState, saveState } from '../src/shared/persistence'
import { createStarterOrganizers } from '../src/shared/starter'
import { addManualItem, addOrganizer, assignItemByDrop, loadStarter, moveOrganizerOnCanvas } from '../src/shared/state'

const dirs: string[] = []

function tempRoot(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'room-layout-'))
  dirs.push(dir)
  return dir
}

afterEach(() => {
  for (const dir of dirs.splice(0)) fs.rmSync(dir, { recursive: true, force: true })
})

describe('room coordinates persistence', () => {
  it('saves and restores bin x/y positions on the room canvas', () => {
    const root = tempRoot()
    let state = addOrganizer(createEmptyState(), { name: 'Cable Tote', zone: 'Test Bench', drawerCount: 3 })
    state = moveOrganizerOnCanvas(state, state.organizers[0].id, 140, 88)
    saveState(root, state)
    const loaded = loadState(root)
    expect(loaded.organizers[0].x).toBe(140)
    expect(loaded.organizers[0].y).toBe(88)
    expect(loaded.roomZones.length).toBeGreaterThan(3)
  })

  it('places starter bins without stacking them on the same coordinates', () => {
    const bins = createStarterOrganizers()
    const keys = bins.map((bin) => `${bin.x},${bin.y}`)
    expect(new Set(keys).size).toBe(bins.length)
    for (let i = 0; i < bins.length; i += 1) {
      for (let j = i + 1; j < bins.length; j += 1) {
        const a = bins[i]
        const b = bins[j]
        const overlaps = !(a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y)
        expect(overlaps, `${a.name} overlaps ${b.name}`).toBe(false)
      }
    }
  })
})

describe('drag-drop item assignment', () => {
  it('assigns a dragged item to a chosen bin and drawer and queues put-away', () => {
    let state = loadStarter(createEmptyState())
    state = addManualItem(state, { name: 'SATA III Data Cable' })
    const item = state.items[0]
    const tote = state.organizers.find((organizer) => organizer.name === 'Cable Tote')!
    const drawer = tote.compartments[1]
    state = assignItemByDrop(state, item.id, tote.id, drawer.id)
    const placed = state.items.find((entry) => entry.id === item.id)!
    expect(placed.organizerId).toBe(tote.id)
    expect(placed.compartmentId).toBe(drawer.id)
    expect(placed.status).toBe('queued')
    expect(state.tasks.some((task) => task.itemId === item.id && task.destCompartmentId === drawer.id)).toBe(true)
  })

  it('lets the user drop into a non-recommended bin', () => {
    let state = loadStarter(createEmptyState())
    state = addManualItem(state, { name: 'SATA III Data Cable' })
    const goBag = state.organizers.find((organizer) => organizer.name === 'Repair Go-Bag')!
    state = assignItemByDrop(state, state.items[0].id, goBag.id, goBag.compartments[2].id)
    expect(state.items[0].organizerId).toBe(goBag.id)
    expect(state.rules.some((rule) => rule.organizerId === goBag.id)).toBe(true)
  })
})
