import { describe, expect, it } from 'vitest'
import { itemsFromBrainDump } from '../src/shared/brainDump'
import { suggestPlacement } from '../src/shared/placement'
import { createStarterOrganizers } from '../src/shared/starter'
import type { PlacementRule } from '../src/shared/types'

describe('smart placement engine', () => {
  const organizers = createStarterOrganizers()

  it('sends SATA cables to the cable tote with a plain-English reason', () => {
    const [item] = itemsFromBrainDump('SATA cables')
    const suggestion = suggestPlacement(item, organizers, [])
    const organizer = organizers.find((entry) => entry.id === suggestion?.organizerId)
    expect(organizer?.name).toBe('Cable Tote')
    expect(suggestion?.reason.toLowerCase()).toMatch(/cable|cord|tag/)
    const drawer = organizer?.compartments.find((entry) => entry.id === suggestion?.compartmentId)
    expect(drawer?.label.toLowerCase()).toMatch(/sata|data/)
  })

  it('keeps daily bench tools on the test bench caddy', () => {
    const [item] = itemsFromBrainDump('screwdriver')
    const suggestion = suggestPlacement(item, organizers, [])
    const organizer = organizers.find((entry) => entry.id === suggestion?.organizerId)
    expect(organizer?.zone).toBe('Test Bench')
    expect(suggestion?.reason.length).toBeGreaterThan(8)
  })

  it('sends zip ties to the wire management bin, not the tool caddy', () => {
    const [item] = itemsFromBrainDump('zip ties')
    const suggestion = suggestPlacement(item, organizers, [])
    const organizer = organizers.find((entry) => entry.id === suggestion?.organizerId)
    expect(organizer?.name).toBe('Wire Management Bin')
    const drawer = organizer?.compartments.find((entry) => entry.id === suggestion?.compartmentId)
    expect(drawer?.label.toLowerCase()).toMatch(/zip/)
    expect(suggestion?.reason.toLowerCase()).not.toMatch(/daily tools/)
  })

  it('honors a learned keyword override rule', () => {
    const [item] = itemsFromBrainDump('USB-C dongles')
    const goBag = organizers.find((entry) => entry.name === 'Repair Go-Bag')!
    const rules: PlacementRule[] = [
      {
        id: 'rule1',
        keyword: 'usb-c dongles',
        organizerId: goBag.id,
        compartmentId: goBag.compartments[1].id,
        createdAt: new Date().toISOString()
      }
    ]
    const suggestion = suggestPlacement(item, organizers, rules)
    expect(suggestion?.organizerId).toBe(goBag.id)
    expect(suggestion?.reason).toMatch(/Saved rule/)
  })
})
