import fs from 'fs'
import path from 'path'
import { createEmptyState } from './emptyState'
import { migrateState } from './migrate'
import type { AppState, BackupPayload } from './types'

export { migrateState }

export interface StorePaths {
  root: string
  dataFile: string
  photosDir: string
}

export function getStorePaths(root: string): StorePaths {
  return {
    root,
    dataFile: path.join(root, 'data.json'),
    photosDir: path.join(root, 'photos')
  }
}

export function ensureStore(root: string): StorePaths {
  const paths = getStorePaths(root)
  fs.mkdirSync(paths.photosDir, { recursive: true })
  return paths
}

export function loadState(root: string): AppState {
  const paths = ensureStore(root)
  if (!fs.existsSync(paths.dataFile)) {
    const empty = createEmptyState()
    saveState(root, empty)
    return empty
  }
  const raw = fs.readFileSync(paths.dataFile, 'utf8')
  return migrateState(JSON.parse(raw) as Partial<AppState>)
}

export function saveState(root: string, state: AppState): void {
  const paths = ensureStore(root)
  const tmp = `${paths.dataFile}.tmp`
  fs.writeFileSync(tmp, JSON.stringify(state, null, 2), 'utf8')
  fs.renameSync(tmp, paths.dataFile)
}

export function copyPhotoIntoStore(root: string, sourcePath: string, preferredName?: string): string {
  const paths = ensureStore(root)
  const ext = path.extname(preferredName || sourcePath) || '.jpg'
  const fileName = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}${ext.toLowerCase()}`
  const dest = path.join(paths.photosDir, fileName)
  fs.copyFileSync(sourcePath, dest)
  return fileName
}

export function writePhotoBytes(root: string, bytes: Buffer, extension = '.jpg'): string {
  const paths = ensureStore(root)
  const ext = extension.startsWith('.') ? extension : `.${extension}`
  const fileName = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}${ext.toLowerCase()}`
  fs.writeFileSync(path.join(paths.photosDir, fileName), bytes)
  return fileName
}

export function photoAbsolutePath(root: string, photoPath: string): string {
  return path.join(getStorePaths(root).photosDir, path.basename(photoPath))
}

export function exportBackup(root: string, state: AppState): BackupPayload {
  const paths = ensureStore(root)
  const photos: Record<string, string> = {}
  if (fs.existsSync(paths.photosDir)) {
    for (const file of fs.readdirSync(paths.photosDir)) {
      const full = path.join(paths.photosDir, file)
      if (fs.statSync(full).isFile()) {
        photos[file] = fs.readFileSync(full).toString('base64')
      }
    }
  }
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    state: stripSecrets(state),
    photos
  }
}

export function importBackup(root: string, payload: BackupPayload): AppState {
  const paths = ensureStore(root)
  const state = migrateState(payload.state)
  for (const [fileName, base64] of Object.entries(payload.photos ?? {})) {
    fs.writeFileSync(path.join(paths.photosDir, path.basename(fileName)), Buffer.from(base64, 'base64'))
  }
  saveState(root, state)
  return state
}

function stripSecrets(state: AppState): AppState {
  return {
    ...state,
    settings: {
      ...state.settings,
      aiApiKey: ''
    }
  }
}
