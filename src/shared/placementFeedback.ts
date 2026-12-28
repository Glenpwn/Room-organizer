import { drawerDisplayName } from './drawers'
import { suggestPlacement } from './placement'
import type { Item, Organizer, PlacementRule, PlacementSuggestion } from './types'

export interface PlacementFeedback {
  suggestion: PlacementSuggestion | null
  organizer: Organizer | null
  drawerLabel: string | null
  headline: string
  reason: string
}

export function recommendPlacement(
  item: Item,
  organizers: Organizer[],
  rules: PlacementRule[]
): PlacementFeedback {
  const suggestion = suggestPlacement(item, organizers, rules)
  if (!suggestion) {
    return {
      suggestion: null,
      organizer: null,
      drawerLabel: null,
      headline: 'Map a storage bin first',
      reason: 'Add at least one bin so this item has a destination.'
    }
  }

  const organizer = organizers.find((entry) => entry.id === suggestion.organizerId) ?? null
  const compartment = organizer?.compartments.find((entry) => entry.id === suggestion.compartmentId) ?? null
  const drawerLabel = compartment ? drawerDisplayName(compartment) : null
  const destination = organizer
    ? `${organizer.name}${drawerLabel ? ` · ${drawerLabel}` : ''}`
    : 'a storage bin'

  return {
    suggestion,
    organizer,
    drawerLabel,
    headline: `Belongs in ${destination}`,
    reason: suggestion.reason
  }
}

export function formatPlacementSentence(feedback: PlacementFeedback): string {
  if (!feedback.suggestion) return feedback.reason
  return `${feedback.headline} — ${feedback.reason}`
}
