export type OrganizerType =
  | 'drawer-tower'
  | 'storage-bin'
  | 'parts-case'
  | 'pegboard'
  | 'shelf'
  | 'caddy'
  | 'go-bag'
  | 'tote'
  | 'other'

export type UsageFrequency = 'daily-bench' | 'occasional' | 'bulk-storage' | 'grab-and-go'

export type ItemStatus = 'unassigned' | 'suggested' | 'queued' | 'stored'

export type TaskStatus = 'pending' | 'done'

export type ThemeMode = 'dark' | 'light'

export type TaskFilter = 'all' | 'quick-wins' | 'cords-wire' | 'test-bench' | 'pile'

export type DrawerSize = 'small' | 'medium' | 'large'

export type WorkflowStep = 'map' | 'upload' | 'scan' | 'putaway' | 'find' | 'settings'

export type AiProvider = 'none' | 'openai' | 'xai' | 'ollama'

export interface Compartment {
  id: string
  number: number
  name: string
  label: string
  size: DrawerSize
  row: number | null
  col: number | null
}

export interface Organizer {
  id: string
  name: string
  type: OrganizerType
  zone: string
  drawerCount: number
  gridRows: number | null
  gridCols: number | null
  compartments: Compartment[]
  capacity: number
  tags: string[]
  notes: string
  photoPath: string | null
  x: number
  y: number
  width: number
  height: number
  createdAt: string
  updatedAt: string
}

export interface RoomZone {
  id: string
  name: string
  x: number
  y: number
  width: number
  height: number
}

export interface Pile {
  id: string
  name: string
  location: string
  notes: string
  photoPath: string | null
  createdAt: string
}

export interface Item {
  id: string
  name: string
  quantity: number
  category: string
  keywords: string[]
  usage: UsageFrequency
  notes: string
  identification: string
  seenInRoom: string
  photoPath: string | null
  pileId: string | null
  organizerId: string | null
  compartmentId: string | null
  status: ItemStatus
  createdAt: string
}

export interface PlacementRule {
  id: string
  keyword: string
  organizerId: string
  compartmentId: string | null
  createdAt: string
}

export interface PlacementSuggestion {
  itemId: string
  organizerId: string
  compartmentId: string | null
  score: number
  reason: string
}

export interface OrganizeTask {
  id: string
  itemId: string
  sourcePileId: string | null
  destOrganizerId: string
  destCompartmentId: string | null
  status: TaskStatus
  skipCount: number
  createdAt: string
  completedAt: string | null
}

export interface AppSettings {
  theme: ThemeMode
  storageMapped: boolean
  aiProvider: AiProvider
  aiApiKey: string
  aiBaseUrl: string
  aiModel: string
}

export interface VisionConfig {
  provider: AiProvider
  apiKey: string
  baseUrl: string
  model: string
}

export interface RoomScan {
  id: string
  photoPath: string
  createdAt: string
}

export interface AppState {
  version: 1
  organizers: Organizer[]
  roomZones: RoomZone[]
  roomScans: RoomScan[]
  piles: Pile[]
  items: Item[]
  rules: PlacementRule[]
  tasks: OrganizeTask[]
  suggestions: PlacementSuggestion[]
  settings: AppSettings
}

export interface SearchHit {
  kind: 'item' | 'organizer' | 'pile'
  id: string
  title: string
  subtitle: string
  organizerName: string | null
  compartmentName: string | null
  drawerNumber: number | null
  zone: string | null
  itemPhotoPath: string | null
  binPhotoPath: string | null
  photoPath: string | null
  notes: string
}

export interface BackupPayload {
  version: 1
  exportedAt: string
  state: AppState
  photos: Record<string, string>
}

export const ORGANIZER_TYPES: { value: OrganizerType; label: string }[] = [
  { value: 'drawer-tower', label: 'Drawer tower' },
  { value: 'storage-bin', label: 'Storage bin' },
  { value: 'parts-case', label: 'Parts case' },
  { value: 'pegboard', label: 'Pegboard' },
  { value: 'shelf', label: 'Shelf' },
  { value: 'caddy', label: 'Test-bench caddy' },
  { value: 'go-bag', label: 'Go-bag / backpack' },
  { value: 'tote', label: 'Tote / cable bin' },
  { value: 'other', label: 'Other' }
]

export const USAGE_OPTIONS: { value: UsageFrequency; label: string }[] = [
  { value: 'daily-bench', label: 'Daily Bench' },
  { value: 'occasional', label: 'Occasional' },
  { value: 'bulk-storage', label: 'Bulk Storage' },
  { value: 'grab-and-go', label: 'Grab-and-Go' }
]

export const DRAWER_SIZES: { value: DrawerSize; label: string }[] = [
  { value: 'small', label: 'Small' },
  { value: 'medium', label: 'Medium' },
  { value: 'large', label: 'Large' }
]

export const DEFAULT_ZONES = ['Test Bench', 'Closet', 'Under Desk', 'Repair Bag', 'Shelf', 'Storage']
