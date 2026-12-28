import { drawerDisplayName } from './drawers'
import { recommendPlacement, type PlacementFeedback } from './placementFeedback'
import { categorizeItem } from './taxonomy'
import type { RoomScanItem } from './ai'
import type { Item, Organizer, PlacementRule } from './types'

export interface ReconciledScanItem {
  spotted: RoomScanItem
  item: Item
  feedback: PlacementFeedback
  usedModelHint: boolean
}

export function resolveStorageHint(
  organizers: Organizer[],
  suggestedBin: string,
  suggestedDrawer: string
): { organizer: Organizer; compartmentId: string | null } | null {
  const binNeedle = suggestedBin.trim().toLowerCase()
  if (!binNeedle) return null
  const organizer = organizers.find(
    (entry) => entry.name.toLowerCase() === binNeedle || entry.name.toLowerCase().includes(binNeedle) || binNeedle.includes(entry.name.toLowerCase())
  )
  if (!organizer) return null

  const drawerNeedle = suggestedDrawer.trim().toLowerCase()
  if (!drawerNeedle) {
    return { organizer, compartmentId: organizer.compartments[0]?.id ?? null }
  }

  const compartment = organizer.compartments.find((entry) => {
    const label = `${entry.number} ${entry.label} ${entry.name} ${drawerDisplayName(entry)}`.toLowerCase()
    return label.includes(drawerNeedle) || drawerNeedle.includes(String(entry.number))
  })
  return { organizer, compartmentId: compartment?.id ?? organizer.compartments[0]?.id ?? null }
}

export function reconcileRoomScanPlacement(
  spotted: RoomScanItem,
  item: Item,
  organizers: Organizer[],
  rules: PlacementRule[]
): ReconciledScanItem {
  const local = recommendPlacement(item, organizers, rules)
  const hinted = resolveStorageHint(organizers, spotted.suggestedBin, spotted.suggestedDrawer)

  if (!hinted || !local.suggestion) {
    return { spotted, item, feedback: local, usedModelHint: false }
  }

  const compartment = hinted.organizer.compartments.find((entry) => entry.id === hinted.compartmentId) ?? null
  const agrees = local.suggestion.organizerId === hinted.organizer.id
  if (!agrees) {
    return { spotted, item, feedback: local, usedModelHint: false }
  }

  return {
    spotted,
    item,
    usedModelHint: true,
    feedback: {
      suggestion: {
        itemId: item.id,
        organizerId: hinted.organizer.id,
        compartmentId: hinted.compartmentId,
        score: local.suggestion.score,
        reason: `${local.suggestion.reason} · matches the room-scan hint`
      },
      organizer: hinted.organizer,
      drawerLabel: compartment ? drawerDisplayName(compartment) : local.drawerLabel,
      headline: `Belongs in ${hinted.organizer.name}${compartment ? ` · ${drawerDisplayName(compartment)}` : ''}`,
      reason: `${local.reason} · matches the room-scan hint`
    }
  }
}

export function itemFromRoomScan(spotted: RoomScanItem, photoPath: string, pileId: string | null): Omit<Item, 'id' | 'createdAt'> {
  const classified = categorizeItem(spotted.name)
  return {
    name: spotted.name,
    quantity: spotted.quantity,
    category: spotted.category || classified.category,
    keywords: classified.keywords,
    usage: spotted.usage || classified.usage,
    notes: spotted.seenInRoom,
    identification: spotted.description || spotted.identification,
    seenInRoom: spotted.seenInRoom,
    photoPath,
    pileId,
    organizerId: null,
    compartmentId: null,
    status: 'unassigned'
  }
}
