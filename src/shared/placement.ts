import { categoryTags, isCordOrWire } from './taxonomy'
import { normalizeText, tokenize } from './ids'
import type {
  Compartment,
  Item,
  Organizer,
  PlacementRule,
  PlacementSuggestion,
  UsageFrequency
} from './types'

const TYPE_AFFINITY: Record<string, string[]> = {
  'Power & Display Cables': ['tote', 'storage-bin', 'drawer-tower'],
  'Data/USB/SATA Cords': ['tote', 'storage-bin', 'drawer-tower'],
  'Wire Management & Ties': ['storage-bin', 'drawer-tower'],
  'Fasteners & Standoffs': ['parts-case', 'drawer-tower'],
  'Components & Boards': ['storage-bin', 'shelf', 'drawer-tower'],
  'Storage & Drives': ['storage-bin', 'parts-case', 'shelf'],
  'Adapters & Dongles': ['parts-case', 'go-bag', 'drawer-tower'],
  'Repair & Diagnostic Tools': ['caddy', 'pegboard', 'go-bag'],
  'Thermal & Cleaning': ['caddy', 'shelf', 'storage-bin'],
  'Spare Parts': ['storage-bin', 'drawer-tower', 'shelf']
}

const USAGE_ZONES: Record<UsageFrequency, string[]> = {
  'daily-bench': ['test bench'],
  occasional: ['under desk', 'shelf', 'test bench'],
  'bulk-storage': ['closet', 'storage'],
  'grab-and-go': ['repair bag']
}

export function suggestPlacement(
  item: Item,
  organizers: Organizer[],
  rules: PlacementRule[]
): PlacementSuggestion | null {
  if (organizers.length === 0) return null

  const learned = matchLearnedRule(item, organizers, rules)
  if (learned) return learned

  let best: PlacementSuggestion | null = null
  for (const organizer of organizers) {
    const scored = scoreOrganizer(item, organizer)
    if (!best || scored.score > best.score) {
      best = scored
    }
  }
  return best
}

export function suggestAll(
  items: Item[],
  organizers: Organizer[],
  rules: PlacementRule[]
): PlacementSuggestion[] {
  return items
    .filter((item) => item.status === 'unassigned' || item.status === 'suggested')
    .map((item) => suggestPlacement(item, organizers, rules))
    .filter((suggestion): suggestion is PlacementSuggestion => suggestion !== null)
}

function matchLearnedRule(
  item: Item,
  organizers: Organizer[],
  rules: PlacementRule[]
): PlacementSuggestion | null {
  const haystack = normalizeText(`${item.name} ${item.category} ${item.keywords.join(' ')}`)
  const ranked = [...rules].sort((a, b) => b.keyword.length - a.keyword.length)

  for (const rule of ranked) {
    const keyword = normalizeText(rule.keyword)
    if (!keyword || !haystack.includes(keyword)) continue
    const organizer = organizers.find((entry) => entry.id === rule.organizerId)
    if (!organizer) continue
    const compartment = pickCompartment(item, organizer, rule.compartmentId)
    return {
      itemId: item.id,
      organizerId: organizer.id,
      compartmentId: compartment?.id ?? null,
      score: 1000,
      reason: `Saved rule: “${rule.keyword}” goes to ${organizer.name}`
    }
  }
  return null
}

function scoreOrganizer(item: Item, organizer: Organizer): PlacementSuggestion {
  const reasons: string[] = []
  let score = 0

  const itemTags = new Set(
    [...item.keywords, ...categoryTags(item.category), ...tokenize(item.name), ...tokenize(item.category)].map(
      (tag) => normalizeText(tag)
    )
  )
  const organizerTags = organizer.tags.map((tag) => normalizeText(tag))
  const tagHits = organizerTags.filter((tag) =>
    [...itemTags].some((itemTag) => itemTag.includes(tag) || tag.includes(itemTag))
  )
  if (tagHits.length > 0) {
    score += 18 * tagHits.length
    reasons.push(`Matches ${prettyTags(tagHits)} tags`)
  }

  const preferredTypes = TYPE_AFFINITY[item.category] ?? []
  if (preferredTypes.includes(organizer.type)) {
    score += 16
    reasons.push(`Fits a ${organizer.type.replace('-', ' ')}`)
  }

  const zone = normalizeText(organizer.zone)
  const preferredZones = USAGE_ZONES[item.usage]
  if (preferredZones.some((preferred) => zone.includes(preferred))) {
    score += 14
    if (item.usage === 'daily-bench') {
      reasons.push(
        item.category === 'Repair & Diagnostic Tools'
          ? 'keeps daily tools on the Test Bench'
          : `keeps ${item.category.toLowerCase()} close at hand`
      )
    }
    else if (item.usage === 'bulk-storage') reasons.push('bulk storage stays out of the way')
    else if (item.usage === 'grab-and-go') reasons.push('ready for grab-and-go repairs')
    else reasons.push(`matches ${organizer.zone} for occasional use`)
  }

  if (item.usage === 'daily-bench' && zone.includes('test bench')) {
    score += 8
  }
  if (item.usage === 'bulk-storage' && (zone.includes('closet') || organizer.type === 'storage-bin')) {
    score += 6
  }
  if (item.usage === 'grab-and-go' && organizer.type === 'go-bag') {
    score += 12
    reasons.push('belongs in the repair bag')
  }
  if (
    item.usage === 'daily-bench' &&
    item.category === 'Repair & Diagnostic Tools' &&
    (organizer.type === 'caddy' || organizer.type === 'pegboard')
  ) {
    score += 10
    reasons.push('frequent bench gear stays within reach')
  }

  if (item.category === 'Wire Management & Ties' && /wire management|ties|velcro/.test(`${organizer.name} ${organizer.tags.join(' ')}`.toLowerCase())) {
    score += 22
    reasons.push('ties and sleeves stay in the wire-management bin')
  }

  if (
    item.category !== 'Wire Management & Ties' &&
    isCordOrWire(item.category, item.name) &&
    /cable|cord|tote/.test(`${organizer.name} ${organizer.tags.join(' ')}`.toLowerCase())
  ) {
    score += 12
    reasons.push('cords stay together')
  }

  if (organizer.capacity >= 95) {
    score -= 25
    reasons.push('almost full, used only if nothing else fits')
  } else if (organizer.capacity >= 80) {
    score -= 8
  } else {
    score += Math.max(0, 8 - Math.round(organizer.capacity / 15))
  }

  const compartment = pickCompartment(item, organizer, null)
  if (compartment) {
    score += 6
    reasons.push(`goes in Drawer ${compartment.number}${compartment.label ? ` · ${compartment.label}` : ''}`)
  }

  if (reasons.length === 0) {
    reasons.push(`Best available home in ${organizer.zone || organizer.name}`)
  }

  const uniqueReasons = Array.from(new Set(reasons)).slice(0, 3)
  return {
    itemId: item.id,
    organizerId: organizer.id,
    compartmentId: compartment?.id ?? null,
    score,
    reason: uniqueReasons.join(' · ')
  }
}

export function pickCompartment(
  item: Item,
  organizer: Organizer,
  preferredId: string | null
): Compartment | null {
  if (preferredId) {
    const preferred = organizer.compartments.find((compartment) => compartment.id === preferredId)
    if (preferred) return preferred
  }
  if (organizer.compartments.length === 0) return null

  const needles = [item.name, item.category, ...item.keywords].map((value) => normalizeText(value))
  let best: Compartment | null = null
  let bestScore = 0
  for (const compartment of organizer.compartments) {
    const name = normalizeText(`${compartment.name} ${compartment.label} drawer ${compartment.number}`)
    let score = 0
    for (const needle of needles) {
      if (!needle) continue
      if (name.includes(needle) || needle.includes(name)) score += 3
      for (const token of tokenize(needle)) {
        if (name.includes(token)) score += 1
      }
    }
    if (score > 0 && item.quantity >= 20 && compartment.size === 'large') score += 2
    if (score > 0 && item.quantity <= 3 && compartment.size === 'small') score += 1
    if (score > bestScore) {
      bestScore = score
      best = compartment
    }
  }
  return bestScore > 0 ? best : organizer.compartments[0]
}

function prettyTags(tags: string[]): string {
  return tags
    .slice(0, 2)
    .map((tag) => tag.replace(/\b\w/g, (char) => char.toUpperCase()))
    .join(' & ')
}

export function learnRuleFromOverride(
  item: Item,
  organizerId: string,
  compartmentId: string | null
): { keyword: string; organizerId: string; compartmentId: string | null } {
  const keyword = normalizeText(item.name) || normalizeText(item.category)
  return { keyword, organizerId, compartmentId }
}
