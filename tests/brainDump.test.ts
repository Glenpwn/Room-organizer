import { describe, expect, it } from 'vitest'
import { itemsFromBrainDump, parseBrainDump } from '../src/shared/brainDump'

describe('brain-dump parser', () => {
  it('splits a comma-separated PC repair list and categorizes items', () => {
    const parsed = parseBrainDump(
      'SATA cables, 100 zip ties, DisplayPort cords, M.2 screws, thermal paste, USB-C dongles'
    )
    expect(parsed.map((item) => item.name)).toEqual([
      'SATA cables',
      'zip ties',
      'DisplayPort cords',
      'M.2 screws',
      'thermal paste',
      'USB-C dongles'
    ])
    expect(parsed[1].quantity).toBe(100)
    expect(parsed[0].category).toBe('Data/USB/SATA Cords')
    expect(parsed[2].category).toBe('Power & Display Cables')
    expect(parsed[3].category).toBe('Fasteners & Standoffs')
    expect(parsed[4].category).toBe('Thermal & Cleaning')
    expect(parsed[5].category).toBe('Adapters & Dongles')
  })

  it('accepts multi-line dumps and x-quantity notation', () => {
    const parsed = parseBrainDump('HDMI cables x3\nvelcro straps\n- spare SSD')
    expect(parsed).toHaveLength(3)
    expect(parsed[0].quantity).toBe(3)
    expect(parsed[1].category).toBe('Wire Management & Ties')
    expect(parsed[2].category).toBe('Storage & Drives')
  })

  it('creates unassigned items ready for placement', () => {
    const items = itemsFromBrainDump('thermal paste')
    expect(items).toHaveLength(1)
    expect(items[0].status).toBe('unassigned')
    expect(items[0].photoPath).toBeNull()
  })
})
