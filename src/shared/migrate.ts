import { generateDrawers } from './drawers'
import { createEmptyState } from './emptyState'
import { BIN_HEIGHT, BIN_WIDTH, DEFAULT_ROOM_ZONES, nextBinPosition } from './room'
import type { AppState, Compartment, Organizer } from './types'

export function migrateState(input: Partial<AppState> | null | undefined): AppState {
  const empty = createEmptyState()
  if (!input || typeof input !== 'object') return empty

  const organizers = (input.organizers ?? []).map((organizer, index) => migrateOrganizer(organizer, index, input.organizers ?? []))
  return {
    version: 1,
    organizers,
    roomZones:
      input.roomZones && input.roomZones.some((zone) => zone.x + zone.width > 980)
        ? DEFAULT_ROOM_ZONES.map((zone) => ({ ...zone }))
        : input.roomZones && input.roomZones.length > 0
          ? input.roomZones
          : DEFAULT_ROOM_ZONES.map((zone) => ({ ...zone })),
    roomScans: input.roomScans ?? [],
    piles: input.piles ?? [],
    items: (input.items ?? []).map((item) => ({
      ...item,
      identification: item.identification ?? '',
      seenInRoom: item.seenInRoom ?? '',
      photoPath: item.photoPath ?? null,
      pileId: item.pileId ?? null,
      organizerId: item.organizerId ?? null,
      compartmentId: item.compartmentId ?? null
    })),
    rules: input.rules ?? [],
    tasks: input.tasks ?? [],
    suggestions: input.suggestions ?? [],
    settings: {
      ...empty.settings,
      ...(input.settings ?? {}),
      aiApiKey: input.settings?.aiApiKey ?? '',
      aiProvider: input.settings?.aiProvider ?? empty.settings.aiProvider,
      aiBaseUrl: input.settings?.aiBaseUrl ?? empty.settings.aiBaseUrl,
      aiModel: input.settings?.aiModel ?? empty.settings.aiModel
    }
  }
}

function migrateOrganizer(organizer: Organizer, index: number, all: Organizer[]): Organizer {
  const compartments = (organizer.compartments ?? []).map((compartment, compartmentIndex) =>
    migrateCompartment(compartment, compartmentIndex)
  )
  const drawerCount = organizer.drawerCount || compartments.length || 1
  const fallback = nextBinPosition(all.slice(0, index), organizer.zone)
  return {
    ...organizer,
    drawerCount,
    gridRows: organizer.gridRows ?? null,
    gridCols: organizer.gridCols ?? null,
    compartments: compartments.length > 0 ? compartments : generateDrawers(drawerCount),
    photoPath: organizer.photoPath ?? null,
    tags: organizer.tags ?? [],
    notes: organizer.notes ?? '',
    capacity: organizer.capacity ?? 10,
    x: Number.isFinite(organizer.x) ? organizer.x : fallback.x,
    y: Number.isFinite(organizer.y) ? organizer.y : fallback.y,
    width: organizer.width || BIN_WIDTH,
    height: organizer.height || BIN_HEIGHT
  }
}

function migrateCompartment(compartment: Partial<Compartment>, index: number): Compartment {
  const number = compartment.number ?? index + 1
  return {
    id: compartment.id ?? `cmp_migrated_${number}`,
    number,
    name: compartment.name ?? `Drawer ${number}`,
    label: compartment.label ?? '',
    size: compartment.size ?? 'medium',
    row: compartment.row ?? null,
    col: compartment.col ?? null
  }
}
