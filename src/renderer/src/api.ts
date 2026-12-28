import { createEmptyState } from '@shared/emptyState'
import { migrateState } from '@shared/migrate'
import type { AppState } from '@shared/types'
import type { RoomOrganizerApi } from '../../preload/index.d'

const STATE_KEY = 'room-organizer-state'
const PHOTO_KEY = 'room-organizer-photos'

function readBrowserState(): AppState {
  const raw = localStorage.getItem(STATE_KEY)
  if (!raw) return createEmptyState()
  try {
    return migrateState(JSON.parse(raw) as AppState)
  } catch {
    return createEmptyState()
  }
}

function readPhotos(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(PHOTO_KEY) || '{}') as Record<string, string>
  } catch {
    return {}
  }
}

function writePhotos(photos: Record<string, string>): void {
  localStorage.setItem(PHOTO_KEY, JSON.stringify(photos))
}

async function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })
}

function browserApi(): RoomOrganizerApi {
  return {
    loadState: async () => readBrowserState(),
    saveState: async (state) => {
      localStorage.setItem(STATE_KEY, JSON.stringify(state))
      return true
    },
    getDataPath: async () => 'Browser preview storage',
    openDataFolder: async () => undefined,
    pickPhoto: async () => {
      const files = await pickBrowserFiles(false)
      return files[0] ?? null
    },
    pickPhotos: async () => pickBrowserFiles(true),
    importPhotoPath: async () => {
      throw new Error('Path import is only available in the desktop app.')
    },
    importPhotoBytes: async (bytes, extension) => {
      const blob = new Blob([bytes])
      const file = new File([blob], `capture${extension || '.jpg'}`, { type: blob.type || 'image/jpeg' })
      return storeBrowserPhoto(file)
    },
    pathForFile: () => '',
    photoUrl: (photoPath) => {
      if (!photoPath) return ''
      return readPhotos()[photoPath] || ''
    },
    exportBackup: async () => {
      const payload = {
        version: 1,
        exportedAt: new Date().toISOString(),
        state: readBrowserState(),
        photos: readPhotos()
      }
      const blob = new Blob([JSON.stringify(payload)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = 'room-organizer-backup.json'
      link.click()
      URL.revokeObjectURL(url)
      return true
    },
    importBackup: async () => null,
    analyzeDrawers: async () => {
      throw new Error('Vision analysis needs the desktop app and a configured provider.')
    },
    analyzeItems: async () => {
      throw new Error('Vision analysis needs the desktop app and a configured provider.')
    },
    analyzeRoom: async () => {
      throw new Error('Room Scan AI needs the desktop app and a configured provider.')
    }
  }
}

async function storeBrowserPhoto(file: File): Promise<string> {
  const id = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}.jpg`
  const photos = readPhotos()
  photos[id] = await fileToDataUrl(file)
  writePhotos(photos)
  return id
}

async function pickBrowserFiles(multiple: boolean): Promise<string[]> {
  return new Promise((resolve) => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = 'image/*'
    input.multiple = multiple
    input.onchange = async () => {
      const files = Array.from(input.files ?? [])
      const ids: string[] = []
      for (const file of files) ids.push(await storeBrowserPhoto(file))
      resolve(ids)
    }
    input.click()
  })
}

export async function importDroppedFiles(files: File[]): Promise<string[]> {
  const api = getApi()
  const ids: string[] = []
  for (const file of files) {
    if (!file.type.startsWith('image/')) continue
    const nativePath = api.pathForFile(file)
    if (nativePath) {
      ids.push(await api.importPhotoPath(nativePath))
    } else {
      ids.push(await api.importPhotoBytes(await file.arrayBuffer(), file.name.slice(file.name.lastIndexOf('.')) || '.jpg'))
    }
  }
  return ids
}

export function getApi(): RoomOrganizerApi {
  return window.roomOrganizer ?? browserApi()
}
