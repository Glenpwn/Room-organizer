import { describe, expect, it } from 'vitest'
import { parseVisionHttpResponse } from '../src/shared/ai'
import { createEmptyState } from '../src/shared/emptyState'
import { formatPlacementSentence, recommendPlacement } from '../src/shared/placementFeedback'
import { addManualItem, loadStarter } from '../src/shared/state'

function chatResponse(content: string) {
  return {
    choices: [{ message: { content } }]
  }
}

describe('multi-item vision response parser', () => {
  it('parses a mocked single-item HTTP response', () => {
    const items = parseVisionHttpResponse(
      chatResponse(
        JSON.stringify({
          items: [
            {
              name: 'SATA III Data Cable',
              identification: 'Connects 2.5" SSDs or HDDs to a motherboard SATA port',
              category: 'Data/USB/SATA Cords',
              usage: 'occasional',
              quantity: 1
            }
          ]
        })
      )
    )
    expect(items).toHaveLength(1)
    expect(items[0].name).toBe('SATA III Data Cable')
    expect(items[0].identification).toMatch(/SATA port/)
  })

  it('parses a mocked multi-item HTTP response', () => {
    const items = parseVisionHttpResponse(
      chatResponse(
        JSON.stringify({
          items: [
            {
              name: 'M.2 NVMe Standoff & Screw',
              identification: 'Holds an M.2 SSD on the motherboard.',
              category: 'Fasteners & Standoffs',
              usage: 'daily-bench',
              quantity: 2
            },
            {
              name: 'DisplayPort-to-HDMI Adapter',
              identification: 'Converts DisplayPort output to HDMI.',
              category: 'Adapters & Dongles',
              usage: 'grab-and-go',
              quantity: 1
            }
          ]
        })
      )
    )
    expect(items.map((item) => item.name)).toEqual(['M.2 NVMe Standoff & Screw', 'DisplayPort-to-HDMI Adapter'])
    expect(items[0].quantity).toBe(2)
  })

  it('returns an empty list for malformed responses', () => {
    expect(parseVisionHttpResponse(chatResponse('not json at all'))).toEqual([])
    expect(parseVisionHttpResponse({ choices: [{ message: { content: '{"items":[{}]}' } }] })).toEqual([])
    expect(parseVisionHttpResponse(null)).toEqual([])
  })
})

describe('active placement feedback engine', () => {
  it('recommends a bin and drawer with a plain-English sentence', () => {
    let state = loadStarter(createEmptyState())
    state = addManualItem(state, { name: 'SATA III Data Cable', identification: 'Drive data cable' })
    const feedback = recommendPlacement(state.items[0], state.organizers, state.rules)
    expect(feedback.organizer?.name).toBe('Cable Tote')
    expect(feedback.headline).toMatch(/Belongs in Cable Tote/)
    expect(feedback.drawerLabel).toMatch(/Drawer/)
    expect(formatPlacementSentence(feedback)).toMatch(/Cable Tote/)
  })
})
