import type { AiProvider, UsageFrequency, VisionConfig } from './types'
import { USAGE_OPTIONS } from './types'

export interface DrawerAnalysis {
  drawerCount: number
  rows: number | null
  cols: number | null
  notes: string
}

export interface IdentifiedItem {
  name: string
  identification: string
  category: string
  usage: UsageFrequency
  quantity: number
}

export interface RoomScanItem extends IdentifiedItem {
  description: string
  seenInRoom: string
  suggestedBin: string
  suggestedDrawer: string
}

export interface ItemAnalysis {
  name: string
  categoryHint: string
  notes: string
}

export function defaultModel(provider: AiProvider): string {
  if (provider === 'xai') return 'grok-2-vision-latest'
  if (provider === 'ollama') return 'llama3.2-vision'
  if (provider === 'openai') return 'gpt-4o-mini'
  return ''
}

export function defaultBaseUrl(provider: AiProvider): string {
  if (provider === 'xai') return 'https://api.x.ai/v1'
  if (provider === 'ollama') return 'http://localhost:11434'
  if (provider === 'openai') return 'https://api.openai.com/v1'
  return ''
}

export function visionEndpoint(config: VisionConfig): string {
  const base = (config.baseUrl || defaultBaseUrl(config.provider)).replace(/\/$/, '')
  if (base.endsWith('/chat/completions')) return base
  if (config.provider === 'ollama' && !base.endsWith('/v1')) return `${base}/v1/chat/completions`
  return `${base}/chat/completions`
}

export function isVisionConfigured(config: VisionConfig): boolean {
  if (config.provider === 'none') return false
  if (config.provider === 'ollama') return Boolean((config.baseUrl || defaultBaseUrl('ollama')).trim())
  return Boolean(config.apiKey.trim())
}

export function buildDrawerPrompt(): string {
  return [
    'You are helping a PC repair technician map a physical storage organizer.',
    'Look at the photo and count drawers, bins, or compartments.',
    'Return ONLY compact JSON with keys: drawerCount (number), rows (number or null), cols (number or null), notes (short string).',
    'If it is a single open bin with no dividers, use drawerCount 1.'
  ].join(' ')
}

export function buildItemPrompt(): string {
  return [
    'You are helping a PC repair technician identify electronics in a photo. The photo may contain one item or many items.',
    'Return ONLY compact JSON with key items, an array of objects.',
    'Each object must include: name (specific item name), identification (one plain-English sentence explaining what it is and what it connects), category (one of: Power & Display Cables, Data/USB/SATA Cords, Wire Management & Ties, Fasteners & Standoffs, Components & Boards, Storage & Drives, Adapters & Dongles, Repair & Diagnostic Tools, Thermal & Cleaning, Spare Parts, Uncategorized), usage (daily-bench, occasional, bulk-storage, or grab-and-go), quantity (number).',
    'List every distinct item you can see. If several identical cables are present, use one entry with quantity.'
  ].join(' ')
}

export function parseJsonValue(text: string): unknown {
  const trimmed = text.trim()
  const objectStart = trimmed.indexOf('{')
  const arrayStart = trimmed.indexOf('[')
  const start =
    objectStart >= 0 && (arrayStart < 0 || objectStart < arrayStart) ? objectStart : arrayStart
  if (start < 0) return null
  const endChar = trimmed[start] === '[' ? ']' : '}'
  const end = trimmed.lastIndexOf(endChar)
  if (end <= start) return null
  try {
    return JSON.parse(trimmed.slice(start, end + 1))
  } catch {
    return null
  }
}

export function parseJsonObject(text: string): Record<string, unknown> | null {
  const value = parseJsonValue(text)
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : null
}

export function parseDrawerAnalysis(text: string): DrawerAnalysis | null {
  const data = parseJsonObject(text)
  if (!data) return null
  const drawerCount = Number(data.drawerCount)
  if (!Number.isFinite(drawerCount) || drawerCount < 1) return null
  const rows = data.rows == null ? null : Number(data.rows)
  const cols = data.cols == null ? null : Number(data.cols)
  return {
    drawerCount: Math.max(1, Math.min(96, Math.round(drawerCount))),
    rows: rows && Number.isFinite(rows) ? Math.round(rows) : null,
    cols: cols && Number.isFinite(cols) ? Math.round(cols) : null,
    notes: typeof data.notes === 'string' ? data.notes : ''
  }
}

export function parseItemAnalysis(text: string): ItemAnalysis | null {
  const items = parseIdentifiedItems(text)
  if (items.length === 0) return null
  return {
    name: items[0].name,
    categoryHint: items[0].category,
    notes: items[0].identification
  }
}

export function summarizeStorageForScan(
  organizers: Array<{
    name: string
    zone: string
    compartments: Array<{ number: number; label: string; name: string }>
  }>
): string {
  if (organizers.length === 0) return 'No storage bins are configured yet.'
  return organizers
    .map((organizer) => {
      const drawers = organizer.compartments
        .map((compartment) => `Drawer ${compartment.number}${compartment.label ? ` ${compartment.label}` : ''}`)
        .join(', ')
      return `${organizer.name} (${organizer.zone}): ${drawers || 'no drawers'}`
    })
    .join(' | ')
}

export function buildRoomScanPrompt(storageSummary: string): string {
  return [
    'You are helping a PC repair technician scan a whole room, desk, test bench, floor area, or corner.',
    'Spot every loose or out-of-place item or cluster: cables, tools, components, adapters, wire management, loose hardware, and similar gear.',
    'Configured storage bins and drawers:',
    storageSummary,
    'Return ONLY compact JSON with key items, an array of objects.',
    'Each object must include: name, description (plain-English explanation), seenInRoom (short location hint such as "front-left of desk" or "tangled under monitor"), category (one of: Power & Display Cables, Data/USB/SATA Cords, Wire Management & Ties, Fasteners & Standoffs, Components & Boards, Storage & Drives, Adapters & Dongles, Repair & Diagnostic Tools, Thermal & Cleaning, Spare Parts, Uncategorized), usageFrequency (daily-bench, occasional, bulk-storage, or grab-and-go), quantity, suggestedBin (optional bin name from the configured list), suggestedDrawer (optional drawer label or number).',
    'Only suggest a bin or drawer that appears in the configured storage list.'
  ].join(' ')
}

export function parseRoomScanItems(text: string): RoomScanItem[] {
  const value = parseJsonValue(text)
  if (!value) return []
  const rawItems = Array.isArray(value)
    ? value
    : typeof value === 'object' && value && Array.isArray((value as { items?: unknown }).items)
      ? (value as { items: unknown[] }).items
      : typeof value === 'object' && value && typeof (value as { name?: unknown }).name === 'string'
        ? [value]
        : []

  return rawItems
    .map(normalizeRoomScanItem)
    .filter((item): item is RoomScanItem => item !== null)
}

export function parseRoomScanHttpResponse(payload: unknown): RoomScanItem[] {
  return parseRoomScanItems(extractMessageText(payload) || (typeof payload === 'string' ? payload : JSON.stringify(payload ?? '')))
}

export function parseIdentifiedItems(text: string): IdentifiedItem[] {
  const value = parseJsonValue(text)
  if (!value) return []
  const rawItems = Array.isArray(value)
    ? value
    : typeof value === 'object' && value && Array.isArray((value as { items?: unknown }).items)
      ? ((value as { items: unknown[] }).items)
      : typeof value === 'object' && value && typeof (value as { name?: unknown }).name === 'string'
        ? [value]
        : []

  return rawItems
    .map(normalizeIdentifiedItem)
    .filter((item): item is IdentifiedItem => item !== null)
}

export function parseVisionHttpResponse(payload: unknown): IdentifiedItem[] {
  return parseIdentifiedItems(extractMessageText(payload) || (typeof payload === 'string' ? payload : JSON.stringify(payload ?? '')))
}

export function extractMessageText(payload: unknown): string {
  if (!payload || typeof payload !== 'object') return typeof payload === 'string' ? payload : ''
  const choices = (payload as { choices?: Array<{ message?: { content?: unknown } }> }).choices
  const content = choices?.[0]?.message?.content
  if (typeof content === 'string') return content
  if (Array.isArray(content)) {
    return content
      .map((part) => (part && typeof part === 'object' && 'text' in part ? String((part as { text: string }).text) : ''))
      .join('\n')
  }
  const ollama = (payload as { message?: { content?: unknown } }).message?.content
  if (typeof ollama === 'string') return ollama
  return ''
}

function normalizeIdentifiedItem(value: unknown): IdentifiedItem | null {
  if (!value || typeof value !== 'object') return null
  const data = value as Record<string, unknown>
  const name = typeof data.name === 'string' ? data.name.trim() : ''
  if (!name) return null
  const usageRaw =
    typeof data.usage === 'string' ? data.usage : typeof data.usageFrequency === 'string' ? data.usageFrequency : ''
  const usage = USAGE_OPTIONS.some((option) => option.value === usageRaw)
    ? (usageRaw as UsageFrequency)
    : 'occasional'
  const quantity = Number(data.quantity)
  return {
    name,
    identification:
      typeof data.identification === 'string'
        ? data.identification
        : typeof data.description === 'string'
          ? data.description
          : typeof data.notes === 'string'
            ? data.notes
            : '',
    category: typeof data.category === 'string' ? data.category : typeof data.categoryHint === 'string' ? data.categoryHint : 'Uncategorized',
    usage,
    quantity: Number.isFinite(quantity) && quantity > 0 ? Math.round(quantity) : 1
  }
}

function normalizeRoomScanItem(value: unknown): RoomScanItem | null {
  const base = normalizeIdentifiedItem(value)
  if (!base || !value || typeof value !== 'object') return null
  const data = value as Record<string, unknown>
  return {
    ...base,
    description: typeof data.description === 'string' ? data.description : base.identification,
    seenInRoom: typeof data.seenInRoom === 'string' ? data.seenInRoom.trim() : '',
    suggestedBin: typeof data.suggestedBin === 'string' ? data.suggestedBin.trim() : '',
    suggestedDrawer: typeof data.suggestedDrawer === 'string' ? data.suggestedDrawer.trim() : String(data.suggestedDrawer ?? '')
  }
}
