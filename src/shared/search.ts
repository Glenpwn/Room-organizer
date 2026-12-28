import { drawerDisplayName } from './drawers'
import { normalizeText } from './ids'
import type { AppState, SearchHit } from './types'

export function searchAll(state: AppState, query: string): SearchHit[] {
  const needle = normalizeText(query)
  if (!needle) return []

  const hits: SearchHit[] = []

  for (const item of state.items) {
    const organizer = state.organizers.find((entry) => entry.id === item.organizerId)
    const compartment = organizer?.compartments.find((entry) => entry.id === item.compartmentId)
    const pile = state.piles.find((entry) => entry.id === item.pileId)
    const drawerName = compartment ? drawerDisplayName(compartment) : null
    const haystack = normalizeText(
      [
        item.name,
        item.category,
        item.notes,
        item.keywords.join(' '),
        organizer?.name,
        compartment?.name,
        compartment?.label,
        compartment ? `drawer ${compartment.number}` : '',
        organizer?.zone,
        pile?.name
      ]
        .filter(Boolean)
        .join(' ')
    )
    if (!haystack.includes(needle)) continue
    hits.push({
      kind: 'item',
      id: item.id,
      title: item.quantity > 1 ? `${item.quantity} × ${item.name}` : item.name,
      subtitle: organizer
        ? `${item.status === 'stored' ? 'In' : 'Queued for'} ${organizer.name}${drawerName ? ` · ${drawerName}` : ''} · ${organizer.zone}`
        : pile
          ? `Still in pile: ${pile.name}`
          : 'Not placed yet',
      organizerName: organizer?.name ?? null,
      compartmentName: drawerName,
      drawerNumber: compartment?.number ?? null,
      zone: organizer?.zone ?? pile?.location ?? null,
      itemPhotoPath: item.photoPath,
      binPhotoPath: organizer?.photoPath ?? null,
      photoPath: item.photoPath ?? organizer?.photoPath ?? pile?.photoPath ?? null,
      notes: item.notes
    })
  }

  for (const organizer of state.organizers) {
    const haystack = normalizeText(
      [
        organizer.name,
        organizer.type,
        organizer.zone,
        organizer.tags.join(' '),
        organizer.notes,
        organizer.compartments.map((compartment) => drawerDisplayName(compartment)).join(' ')
      ].join(' ')
    )
    if (!haystack.includes(needle)) continue
    hits.push({
      kind: 'organizer',
      id: organizer.id,
      title: organizer.name,
      subtitle: `${organizer.zone} · ${organizer.drawerCount} drawers · ${organizer.capacity}% full`,
      organizerName: organizer.name,
      compartmentName: null,
      drawerNumber: null,
      zone: organizer.zone,
      itemPhotoPath: null,
      binPhotoPath: organizer.photoPath,
      photoPath: organizer.photoPath,
      notes: organizer.notes
    })
  }

  for (const pile of state.piles) {
    const haystack = normalizeText([pile.name, pile.location, pile.notes].join(' '))
    if (!haystack.includes(needle)) continue
    hits.push({
      kind: 'pile',
      id: pile.id,
      title: pile.name,
      subtitle: pile.location || 'Photo pile',
      organizerName: null,
      compartmentName: null,
      drawerNumber: null,
      zone: pile.location || null,
      itemPhotoPath: pile.photoPath,
      binPhotoPath: null,
      photoPath: pile.photoPath,
      notes: pile.notes
    })
  }

  return hits
}
