import { itemsFromBrainDump } from './brainDump'
import { applyDrawerLayout, updateDrawer } from './drawers'
import { createEmptyState } from './emptyState'
import { createId, nowIso, normalizeText } from './ids'
import { learnRuleFromOverride, suggestAll, suggestPlacement } from './placement'
import { applyStarterSetup } from './starter'
import { categorizeItem } from './taxonomy'
import { clampBinPosition, createRoomZone, nextBinPosition, zoneForPoint, BIN_HEIGHT, BIN_WIDTH } from './room'
import { changeTaskDestination, completeTask, createTaskForItem, skipTask } from './taskQueue'
import type {
  AppSettings,
  AppState,
  Item,
  Organizer,
  OrganizerType,
  Pile,
  UsageFrequency
} from './types'

export function refreshSuggestions(state: AppState): AppState {
  return {
    ...state,
    suggestions: suggestAll(state.items, state.organizers, state.rules)
  }
}

export function markStorageMapped(state: AppState, mapped = true): AppState {
  return { ...state, settings: { ...state.settings, storageMapped: mapped } }
}

export function updateSettings(state: AppState, patch: Partial<AppSettings>): AppState {
  return { ...state, settings: { ...state.settings, ...patch } }
}

export function addOrganizer(
  state: AppState,
  input: {
    name: string
    type?: OrganizerType
    zone?: string
    photoPath?: string | null
    drawerCount?: number
    gridRows?: number | null
    gridCols?: number | null
    tags?: string[]
    notes?: string
  }
): AppState {
  const stamp = nowIso()
  const organizer: Organizer = applyDrawerLayout(
    {
      id: createId('org'),
      name: input.name.trim() || 'Untitled bin',
      type: input.type ?? 'storage-bin',
      zone: input.zone?.trim() || 'Storage',
      drawerCount: 1,
      gridRows: null,
      gridCols: null,
      compartments: [],
      capacity: 10,
      tags: input.tags ?? [],
      notes: input.notes ?? '',
      photoPath: input.photoPath ?? null,
      ...nextBinPosition(state.organizers, input.zone),
      width: BIN_WIDTH,
      height: BIN_HEIGHT,
      createdAt: stamp,
      updatedAt: stamp
    },
    input.drawerCount ?? 1,
    input.gridRows ?? null,
    input.gridCols ?? null
  )
  return refreshSuggestions({ ...state, organizers: [...state.organizers, organizer] })
}

export function updateOrganizer(state: AppState, organizerId: string, patch: Partial<Organizer>): AppState {
  return refreshSuggestions({
    ...state,
    organizers: state.organizers.map((organizer) =>
      organizer.id === organizerId ? { ...organizer, ...patch, updatedAt: nowIso() } : organizer
    )
  })
}

export function setOrganizerDrawers(
  state: AppState,
  organizerId: string,
  drawerCount: number,
  gridRows: number | null,
  gridCols: number | null
): AppState {
  return refreshSuggestions({
    ...state,
    organizers: state.organizers.map((organizer) =>
      organizer.id === organizerId ? applyDrawerLayout(organizer, drawerCount, gridRows, gridCols) : organizer
    )
  })
}

export function patchDrawer(
  state: AppState,
  organizerId: string,
  compartmentId: string,
  patch: { label?: string; size?: Organizer['compartments'][number]['size'] }
): AppState {
  return {
    ...state,
    organizers: state.organizers.map((organizer) =>
      organizer.id === organizerId ? updateDrawer(organizer, compartmentId, patch) : organizer
    )
  }
}

export function deleteOrganizer(state: AppState, organizerId: string): AppState {
  return refreshSuggestions({
    ...state,
    organizers: state.organizers.filter((organizer) => organizer.id !== organizerId),
    items: state.items.map((item) =>
      item.organizerId === organizerId
        ? { ...item, organizerId: null, compartmentId: null, status: 'unassigned' }
        : item
    ),
    tasks: state.tasks.filter((task) => task.destOrganizerId !== organizerId),
    rules: state.rules.filter((rule) => rule.organizerId !== organizerId)
  })
}

export function addPile(
  state: AppState,
  input: { name: string; location?: string; photoPath?: string | null; notes?: string }
): AppState {
  const pile: Pile = {
    id: createId('pile'),
    name: input.name.trim() || 'Item photo',
    location: input.location ?? '',
    notes: input.notes ?? '',
    photoPath: input.photoPath ?? null,
    createdAt: nowIso()
  }
  return { ...state, piles: [...state.piles, pile] }
}

export function addItemFromPhoto(
  state: AppState,
  input: {
    name?: string
    photoPath: string
    pileId?: string | null
    category?: string
    usage?: UsageFrequency
    quantity?: number
    identification?: string
    seenInRoom?: string
    notes?: string
  }
): AppState {
  return addManualItem(state, {
    ...input,
    photoPath: input.photoPath
  })
}

export function addManualItem(
  state: AppState,
  input: {
    name?: string
    photoPath?: string | null
    pileId?: string | null
    category?: string
    usage?: UsageFrequency
    quantity?: number
    identification?: string
    seenInRoom?: string
    notes?: string
  }
): AppState {
  const name = input.name?.trim() || 'Unnamed item'
  const classified = categorizeItem(name)
  const item: Item = {
    id: createId('item'),
    name,
    quantity: input.quantity ?? 1,
    category: input.category ?? classified.category,
    keywords: classified.keywords,
    usage: input.usage ?? classified.usage,
    notes: input.notes ?? '',
    identification: input.identification ?? '',
    seenInRoom: input.seenInRoom ?? '',
    photoPath: input.photoPath ?? null,
    pileId: input.pileId ?? null,
    organizerId: null,
    compartmentId: null,
    status: 'unassigned',
    createdAt: nowIso()
  }
  return refreshSuggestions({ ...state, items: [...state.items, item] })
}

export function addIdentifiedItems(
  state: AppState,
  photoPath: string | null,
  pileId: string | null,
  identified: Array<{
    name: string
    identification?: string
    category?: string
    usage?: UsageFrequency
    quantity?: number
  }>
): AppState {
  return identified.reduce(
    (next, entry) =>
      addManualItem(next, {
        name: entry.name,
        identification: entry.identification,
        category: entry.category,
        usage: entry.usage,
        quantity: entry.quantity,
        photoPath,
        pileId
      }),
    state
  )
}

export function addRoomScan(state: AppState, photoPath: string): AppState {
  return {
    ...state,
    roomScans: [...state.roomScans, { id: createId('scan'), photoPath, createdAt: nowIso() }]
  }
}

export function addRoomScanItems(
  state: AppState,
  photoPath: string,
  pileId: string | null,
  spotted: Array<{
    name: string
    identification?: string
    description?: string
    seenInRoom?: string
    category?: string
    usage?: UsageFrequency
    quantity?: number
  }>
): AppState {
  return spotted.reduce(
    (next, entry) =>
      addManualItem(next, {
        name: entry.name,
        identification: entry.description || entry.identification,
        seenInRoom: entry.seenInRoom,
        notes: entry.seenInRoom,
        category: entry.category,
        usage: entry.usage,
        quantity: entry.quantity,
        photoPath,
        pileId
      }),
    state
  )
}

export function dismissScanItem(state: AppState, itemId: string): AppState {
  return refreshSuggestions({
    ...state,
    items: state.items.map((item) => (item.id === itemId ? { ...item, status: 'stored' } : item)),
    tasks: state.tasks.filter((task) => task.itemId !== itemId)
  })
}

export function acceptAllSuggestions(state: AppState): AppState {
  return state.items
    .filter((item) => item.status === 'unassigned' || item.status === 'suggested')
    .reduce((next, item) => acceptSuggestion(next, item.id), state)
}

export function addBrainDump(state: AppState, text: string, pileId: string | null = null): AppState {
  const items = itemsFromBrainDump(text, pileId)
  return refreshSuggestions({ ...state, items: [...state.items, ...items] })
}

export function updateItem(state: AppState, itemId: string, patch: Partial<Item>): AppState {
  const items = state.items.map((item) => {
    if (item.id !== itemId) return item
    const next = { ...item, ...patch }
    if (patch.name && !patch.category) {
      const classified = categorizeItem(patch.name)
      next.category = classified.category
      next.keywords = classified.keywords
      if (!patch.usage) next.usage = classified.usage
    }
    return next
  })
  return refreshSuggestions({ ...state, items })
}

export function deleteItem(state: AppState, itemId: string): AppState {
  return refreshSuggestions({
    ...state,
    items: state.items.filter((item) => item.id !== itemId),
    tasks: state.tasks.filter((task) => task.itemId !== itemId),
    suggestions: state.suggestions.filter((suggestion) => suggestion.itemId !== itemId)
  })
}

export function acceptSuggestion(state: AppState, itemId: string): AppState {
  const suggestion =
    state.suggestions.find((entry) => entry.itemId === itemId) ??
    suggestPlacement(
      state.items.find((item) => item.id === itemId)!,
      state.organizers,
      state.rules
    )
  if (!suggestion) return state
  return placeItem(state, itemId, suggestion.organizerId, suggestion.compartmentId, false)
}

export function overridePlacement(
  state: AppState,
  itemId: string,
  organizerId: string,
  compartmentId: string | null
): AppState {
  return placeItem(state, itemId, organizerId, compartmentId, true)
}

function placeItem(
  state: AppState,
  itemId: string,
  organizerId: string,
  compartmentId: string | null,
  learn: boolean
): AppState {
  const item = state.items.find((entry) => entry.id === itemId)
  if (!item) return state

  const items = state.items.map((entry) =>
    entry.id === itemId
      ? { ...entry, organizerId, compartmentId, status: 'queued' as const }
      : entry
  )

  let rules = state.rules
  if (learn) {
    const learned = learnRuleFromOverride(item, organizerId, compartmentId)
    rules = [
      ...rules.filter((rule) => rule.keyword !== learned.keyword),
      { id: createId('rule'), createdAt: nowIso(), ...learned }
    ]
  }

  const existingTask = state.tasks.find((task) => task.itemId === itemId && task.status === 'pending')
  const tasks = existingTask
    ? changeTaskDestination(state.tasks, existingTask.id, organizerId, compartmentId)
    : (() => {
        const placed = items.find((entry) => entry.id === itemId)!
        const task = createTaskForItem(placed)
        return task ? [...state.tasks, task] : state.tasks
      })()

  return refreshSuggestions({
    ...state,
    items,
    rules,
    tasks,
    organizers: bumpCapacity(state.organizers, organizerId, item.quantity)
  })
}

export function completeOrganizeTask(state: AppState, taskId: string): AppState {
  const task = state.tasks.find((entry) => entry.id === taskId)
  if (!task) return state
  return {
    ...state,
    tasks: completeTask(state.tasks, taskId),
    items: state.items.map((item) => (item.id === task.itemId ? { ...item, status: 'stored' } : item))
  }
}

export function skipOrganizeTask(state: AppState, taskId: string): AppState {
  return { ...state, tasks: skipTask(state.tasks, taskId) }
}

export function changeOrganizeDestination(
  state: AppState,
  taskId: string,
  organizerId: string,
  compartmentId: string | null
): AppState {
  const task = state.tasks.find((entry) => entry.id === taskId)
  if (!task) return state
  return overridePlacement(
    {
      ...state,
      tasks: changeTaskDestination(state.tasks, taskId, organizerId, compartmentId)
    },
    task.itemId,
    organizerId,
    compartmentId
  )
}

export function moveOrganizerOnCanvas(state: AppState, organizerId: string, x: number, y: number): AppState {
  return {
    ...state,
    organizers: state.organizers.map((organizer) => {
      if (organizer.id !== organizerId) return organizer
      const next = clampBinPosition(x, y, organizer.width, organizer.height)
      const zone = zoneForPoint(state.roomZones, next.x + organizer.width / 2, next.y + organizer.height / 2)
      return { ...organizer, ...next, zone: zone?.name ?? organizer.zone, updatedAt: nowIso() }
    })
  }
}

export function resizeOrganizerOnCanvas(
  state: AppState,
  organizerId: string,
  width: number,
  height: number
): AppState {
  return {
    ...state,
    organizers: state.organizers.map((organizer) =>
      organizer.id === organizerId
        ? {
            ...organizer,
            width: Math.max(140, Math.min(280, Math.round(width))),
            height: Math.max(120, Math.min(240, Math.round(height))),
            updatedAt: nowIso()
          }
        : organizer
    )
  }
}

export function updateRoomZone(
  state: AppState,
  zoneId: string,
  patch: Partial<{ name: string; x: number; y: number; width: number; height: number }>
): AppState {
  return {
    ...state,
    roomZones: state.roomZones.map((zone) => (zone.id === zoneId ? { ...zone, ...patch } : zone))
  }
}

export function addRoomZone(state: AppState, name: string, x = 40, y = 40): AppState {
  return { ...state, roomZones: [...state.roomZones, createRoomZone(name, x, y)] }
}

export function assignItemByDrop(
  state: AppState,
  itemId: string,
  organizerId: string,
  compartmentId: string | null
): AppState {
  const suggestion = state.suggestions.find((entry) => entry.itemId === itemId)
  const organizer = state.organizers.find((entry) => entry.id === organizerId)
  const drawerId = compartmentId ?? suggestion?.compartmentId ?? organizer?.compartments[0]?.id ?? null
  const matchesRecommendation =
    suggestion?.organizerId === organizerId && (!compartmentId || suggestion.compartmentId === compartmentId)
  return matchesRecommendation
    ? acceptSuggestion(state, itemId)
    : overridePlacement(state, itemId, organizerId, drawerId)
}

export function loadStarter(state: AppState): AppState {
  return refreshSuggestions(applyStarterSetup(state))
}

export function resetState(): AppState {
  return createEmptyState()
}

function bumpCapacity(organizers: Organizer[], organizerId: string, quantity: number): Organizer[] {
  return organizers.map((organizer) => {
    if (organizer.id !== organizerId) return organizer
    const bump = Math.min(12, Math.max(2, Math.round(quantity / 4) || 2))
    return { ...organizer, capacity: Math.min(100, organizer.capacity + bump), updatedAt: nowIso() }
  })
}

export function hasAiKey(state: AppState): boolean {
  return state.settings.aiProvider === 'ollama'
    ? Boolean(state.settings.aiBaseUrl.trim())
    : state.settings.aiProvider !== 'none' && Boolean(state.settings.aiApiKey.trim())
}

export function keywordFromItem(item: Item): string {
  return normalizeText(item.name)
}
