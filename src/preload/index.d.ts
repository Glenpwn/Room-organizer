import type { AppState, VisionConfig } from '../shared/types'
import type { DrawerAnalysis, IdentifiedItem } from '../shared/ai'

export interface RoomOrganizerApi {
  loadState: () => Promise<AppState>
  saveState: (state: AppState) => Promise<boolean>
  getDataPath: () => Promise<string>
  openDataFolder: () => Promise<void>
  pickPhoto: () => Promise<string | null>
  pickPhotos: () => Promise<string[]>
  importPhotoPath: (filePath: string) => Promise<string>
  importPhotoBytes: (bytes: ArrayBuffer, extension: string) => Promise<string>
  pathForFile: (file: File) => string
  photoUrl: (photoPath: string | null | undefined) => string
  exportBackup: () => Promise<boolean>
  importBackup: () => Promise<AppState | null>
  analyzeDrawers: (config: VisionConfig, photoPath: string) => Promise<DrawerAnalysis>
  analyzeItems: (config: VisionConfig, photoPath: string) => Promise<IdentifiedItem[]>
}

declare global {
  interface Window {
    roomOrganizer?: RoomOrganizerApi
  }
}
