import { categorizeItem } from './taxonomy'
import { createId, nowIso } from './ids'
import type { Item } from './types'

export interface ParsedDumpLine {
  name: string
  quantity: number
  category: string
  keywords: string[]
  usage: Item['usage']
}

const SPLIT_RE = /[\n,;]+|(?:\s+and\s+)/i

export function parseBrainDump(text: string): ParsedDumpLine[] {
  const chunks = text
    .split(SPLIT_RE)
    .map((chunk) => chunk.trim())
    .filter(Boolean)

  const seen = new Set<string>()
  const results: ParsedDumpLine[] = []

  for (const chunk of chunks) {
    const parsed = parseDumpChunk(chunk)
    if (!parsed) continue
    const key = `${parsed.quantity}|${parsed.name.toLowerCase()}`
    if (seen.has(key)) continue
    seen.add(key)
    results.push(parsed)
  }

  return results
}

export function parseDumpChunk(chunk: string): ParsedDumpLine | null {
  const cleaned = chunk.replace(/^[-*•\d.)\s]+/, (match) => {
    // Keep leading quantities like "100 zip ties"; strip list markers like "1." or "- ".
    if (/^\d+\s+/.test(chunk) && !/^\d+[.)]\s+/.test(chunk)) return match
    return match.replace(/\d+\s+/, '')
  }).trim()

  if (!cleaned) return null

  const quantityMatch =
    cleaned.match(/^(?:x\s*)?(\d+)\s*[x×]?\s+(.+)$/i) ||
    cleaned.match(/^(.+?)\s+[x×]\s*(\d+)$/i) ||
    cleaned.match(/^(.+?)\s+\((\d+)\)$/)

  let quantity = 1
  let name = cleaned

  if (quantityMatch) {
    if (/^\d/.test(quantityMatch[1]) && quantityMatch[2] && Number.isNaN(Number(quantityMatch[2]))) {
      quantity = Number(quantityMatch[1])
      name = quantityMatch[2]
    } else if (quantityMatch[2] && !Number.isNaN(Number(quantityMatch[2]))) {
      name = quantityMatch[1]
      quantity = Number(quantityMatch[2])
    }
  }

  name = name.replace(/\s+/g, ' ').trim()
  if (!name) return null
  if (!Number.isFinite(quantity) || quantity < 1) quantity = 1

  const classified = categorizeItem(name)
  return {
    name,
    quantity,
    category: classified.category,
    keywords: classified.keywords,
    usage: classified.usage
  }
}

export function itemsFromBrainDump(text: string, pileId: string | null = null): Item[] {
  return parseBrainDump(text).map((parsed) => ({
    id: createId('item'),
    name: parsed.name,
    quantity: parsed.quantity,
    category: parsed.category,
    keywords: parsed.keywords,
    usage: parsed.usage,
    notes: '',
    identification: '',
    seenInRoom: '',
    photoPath: null,
    pileId,
    organizerId: null,
    compartmentId: null,
    status: 'unassigned',
    createdAt: nowIso()
  }))
}
