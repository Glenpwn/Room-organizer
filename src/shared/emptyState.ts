import { DEFAULT_ROOM_ZONES } from './room'
import type { AppState } from './types'

export function createEmptyState(): AppState {
  return {
    version: 1,
    organizers: [],
    roomZones: DEFAULT_ROOM_ZONES.map((zone) => ({ ...zone })),
    roomScans: [],
    piles: [],
    items: [],
    rules: [],
    tasks: [],
    suggestions: [],
    settings: {
      theme: 'dark',
      storageMapped: false,
      aiProvider: 'none',
      aiApiKey: '',
      aiBaseUrl: 'http://localhost:11434',
      aiModel: ''
    }
  }
}
