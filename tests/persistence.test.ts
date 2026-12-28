import fs from 'fs'
import os from 'os'
import path from 'path'
import { afterEach, describe, expect, it } from 'vitest'
import { createEmptyState } from '../src/shared/emptyState'
import { getDefaultAppDataDir } from '../src/shared/paths'
import {
  copyPhotoIntoStore,
  exportBackup,
  importBackup,
  loadState,
  saveState,
  writePhotoBytes
} from '../src/shared/persistence'
import { addOrganizer } from '../src/shared/state'

const dirs: string[] = []

function tempRoot(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'room-organizer-'))
  dirs.push(dir)
  return dir
}

afterEach(() => {
  for (const dir of dirs.splice(0)) {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

describe('persistence layer', () => {
  it('uses APPDATA on Windows and a local fallback elsewhere', () => {
    expect(getDefaultAppDataDir({ APPDATA: 'C:\\\\Users\\\\tech\\\\AppData\\\\Roaming' }, 'win32')).toContain('RoomOrganizer')
    expect(getDefaultAppDataDir({ XDG_DATA_HOME: '/tmp/xdg' }, 'linux')).toBe(path.join('/tmp/xdg', 'RoomOrganizer'))
  })

  it('round-trips organizers, items, and settings', () => {
    const root = tempRoot()
    const state = addOrganizer(createEmptyState(), { name: 'Cable Tote', drawerCount: 3, photoPath: 'bin.jpg' })
    saveState(root, state)
    const loaded = loadState(root)
    expect(loaded.organizers[0].name).toBe('Cable Tote')
    expect(loaded.organizers[0].drawerCount).toBe(3)
    expect(loaded.organizers[0].compartments).toHaveLength(3)
  })

  it('copies photos into local app storage and restores them from backup', () => {
    const root = tempRoot()
    const source = path.join(root, 'source.jpg')
    fs.writeFileSync(source, Buffer.from('fake-image'))
    const stored = copyPhotoIntoStore(root, source)
    expect(fs.existsSync(path.join(root, 'photos', stored))).toBe(true)

    const extra = writePhotoBytes(root, Buffer.from('webcam'), '.jpg')
    const state = addOrganizer(createEmptyState(), { name: 'Bin', photoPath: stored })
    saveState(root, state)
    const backup = exportBackup(root, state)
    expect(backup.photos[stored]).toBeTruthy()
    expect(backup.photos[extra]).toBeTruthy()
    expect(backup.state.settings.aiApiKey).toBe('')

    const restoredRoot = tempRoot()
    const restored = importBackup(restoredRoot, backup)
    expect(restored.organizers[0].photoPath).toBe(stored)
    expect(fs.existsSync(path.join(restoredRoot, 'photos', stored))).toBe(true)
  })
})
