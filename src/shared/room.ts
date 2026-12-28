import { createId } from './ids'
import type { Organizer, RoomZone } from './types'

export const ROOM_WIDTH = 936
export const ROOM_HEIGHT = 700
export const BIN_WIDTH = 140
export const BIN_HEIGHT = 112

export const DEFAULT_ROOM_ZONES: RoomZone[] = [
  { id: 'zone-bench', name: 'Test Bench', x: 12, y: 12, width: 400, height: 320 },
  { id: 'zone-desk', name: 'Desk', x: 424, y: 12, width: 188, height: 200 },
  { id: 'zone-closet', name: 'Closet', x: 624, y: 12, width: 324, height: 300 },
  { id: 'zone-shelf', name: 'Wall Shelf', x: 12, y: 344, width: 400, height: 150 },
  { id: 'zone-floor', name: 'Floor', x: 424, y: 224, width: 188, height: 220 },
  { id: 'zone-bag', name: 'Repair Bag', x: 624, y: 324, width: 324, height: 200 }
]

const ZONE_ALIASES: Record<string, string> = {
  'under desk': 'Desk',
  storage: 'Floor'
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

export function clampBinPosition(x: number, y: number, width = BIN_WIDTH, height = BIN_HEIGHT): { x: number; y: number } {
  return {
    x: clamp(Math.round(x), 8, ROOM_WIDTH - width - 8),
    y: clamp(Math.round(y), 8, ROOM_HEIGHT - height - 8)
  }
}

export function resolveZoneName(zoneName?: string): string {
  const raw = (zoneName ?? '').trim()
  return ZONE_ALIASES[raw.toLowerCase()] ?? raw
}

export function nextBinPosition(organizers: Organizer[], zoneName?: string): { x: number; y: number } {
  const resolved = resolveZoneName(zoneName)
  const zone = DEFAULT_ROOM_ZONES.find((entry) => entry.name.toLowerCase() === resolved.toLowerCase())
  if (zone) {
    const inZone = organizers.filter((organizer) => resolveZoneName(organizer.zone).toLowerCase() === zone.name.toLowerCase()).length
    const cols = Math.max(1, Math.floor((zone.width - 16) / (BIN_WIDTH + 8)))
    const col = inZone % cols
    const row = Math.floor(inZone / cols)
    return clampBinPosition(zone.x + 10 + col * (BIN_WIDTH + 8), zone.y + 34 + row * (BIN_HEIGHT + 8))
  }
  const index = organizers.length
  return clampBinPosition(24 + (index % 6) * (BIN_WIDTH + 12), 28 + Math.floor(index / 6) * (BIN_HEIGHT + 12))
}

export function zoneForPoint(zones: RoomZone[], x: number, y: number): RoomZone | null {
  return (
    zones.find((zone) => x >= zone.x && x <= zone.x + zone.width && y >= zone.y && y <= zone.y + zone.height) ?? null
  )
}

export function createRoomZone(name: string, x: number, y: number): RoomZone {
  return {
    id: createId('zone'),
    name: name.trim() || 'Zone',
    x: clamp(x, 8, ROOM_WIDTH - 160),
    y: clamp(y, 8, ROOM_HEIGHT - 100),
    width: 220,
    height: 140
  }
}

export function defaultOrganizerLayout(
  index: number,
  zone?: string,
  previous: Organizer[] = []
): Pick<Organizer, 'x' | 'y' | 'width' | 'height'> {
  const position = nextBinPosition(previous.length ? previous : Array.from({ length: index }, () => ({ zone }) as Organizer), zone)
  return { ...position, width: BIN_WIDTH, height: BIN_HEIGHT }
}
