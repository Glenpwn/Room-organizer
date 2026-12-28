import { contextBridge, ipcRenderer, webUtils } from 'electron'
import type { AppState, VisionConfig } from '../shared/types'

const api = {
  loadState: (): Promise<AppState> => ipcRenderer.invoke('state:load'),
  saveState: (state: AppState): Promise<boolean> => ipcRenderer.invoke('state:save', state),
  getDataPath: (): Promise<string> => ipcRenderer.invoke('app:dataPath'),
  openDataFolder: (): Promise<void> => ipcRenderer.invoke('app:openDataFolder'),
  pickPhoto: (): Promise<string | null> => ipcRenderer.invoke('photo:pick'),
  pickPhotos: (): Promise<string[]> => ipcRenderer.invoke('photo:pickMany'),
  importPhotoPath: (filePath: string): Promise<string> => ipcRenderer.invoke('photo:importPath', filePath),
  importPhotoBytes: (bytes: ArrayBuffer, extension: string): Promise<string> =>
    ipcRenderer.invoke('photo:importBytes', bytes, extension),
  pathForFile: (file: File): string => {
    try {
      return webUtils.getPathForFile(file)
    } catch {
      return ''
    }
  },
  photoUrl: (photoPath: string | null | undefined): string =>
    photoPath ? `roomphoto://local/${encodeURIComponent(photoPath)}` : '',
  exportBackup: (): Promise<boolean> => ipcRenderer.invoke('backup:export'),
  importBackup: (): Promise<AppState | null> => ipcRenderer.invoke('backup:import'),
  analyzeDrawers: (config: VisionConfig, photoPath: string) => ipcRenderer.invoke('ai:drawers', config, photoPath),
  analyzeItems: (config: VisionConfig, photoPath: string) => ipcRenderer.invoke('ai:items', config, photoPath),
  analyzeRoom: (config: VisionConfig, photoPath: string, storageSummary: string) =>
    ipcRenderer.invoke('ai:room', config, photoPath, storageSummary)
}

contextBridge.exposeInMainWorld('roomOrganizer', api)

export type RoomOrganizerApi = typeof api
