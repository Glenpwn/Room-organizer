import { app, BrowserWindow, dialog, ipcMain, protocol, shell } from 'electron'
import fs from 'fs'
import path from 'path'
import { analyzeDrawersFromPhoto, analyzeItemsFromPhoto, analyzeRoomFromPhoto } from './aiClient'
import { getDefaultAppDataDir } from '../shared/paths'
import {
  copyPhotoIntoStore,
  exportBackup,
  importBackup,
  loadState,
  photoAbsolutePath,
  saveState,
  writePhotoBytes
} from '../shared/persistence'
import type { AppState, BackupPayload, VisionConfig } from '../shared/types'

protocol.registerSchemesAsPrivileged([
  {
    scheme: 'roomphoto',
    privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true }
  }
])

let mainWindow: BrowserWindow | null = null

function dataRoot(): string {
  return getDefaultAppDataDir()
}

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 840,
    minWidth: 980,
    minHeight: 680,
    backgroundColor: '#1c1c1c',
    title: 'Room Organizer',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  })

  if (process.env.ELECTRON_RENDERER_URL) {
    mainWindow.loadURL(process.env.ELECTRON_RENDERER_URL)
  } else {
    mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'))
  }
}

app.whenReady().then(() => {
  protocol.handle('roomphoto', (request) => {
    const url = new URL(request.url)
    const fileName = decodeURIComponent(url.pathname.replace(/^\//, ''))
    const full = photoAbsolutePath(dataRoot(), fileName)
    if (!fs.existsSync(full)) {
      return new Response('Not found', { status: 404 })
    }
    const data = fs.readFileSync(full)
    const ext = path.extname(full).toLowerCase()
    const mime =
      ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : ext === '.gif' ? 'image/gif' : 'image/jpeg'
    return new Response(data, { headers: { 'content-type': mime } })
  })

  ipcMain.handle('state:load', () => loadState(dataRoot()))
  ipcMain.handle('state:save', (_event, state: AppState) => {
    saveState(dataRoot(), state)
    return true
  })
  ipcMain.handle('app:dataPath', () => dataRoot())
  ipcMain.handle('app:openDataFolder', async () => {
    await shell.openPath(dataRoot())
  })

  ipcMain.handle('photo:pick', async () => {
    const result = await dialog.showOpenDialog(mainWindow!, {
      title: 'Choose a photo',
      properties: ['openFile'],
      filters: [{ name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp'] }]
    })
    if (result.canceled || result.filePaths.length === 0) return null
    return copyPhotoIntoStore(dataRoot(), result.filePaths[0])
  })

  ipcMain.handle('photo:pickMany', async () => {
    const result = await dialog.showOpenDialog(mainWindow!, {
      title: 'Choose photos',
      properties: ['openFile', 'multiSelections'],
      filters: [{ name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp'] }]
    })
    if (result.canceled) return []
    return result.filePaths.map((filePath) => copyPhotoIntoStore(dataRoot(), filePath))
  })

  ipcMain.handle('photo:importPath', (_event, filePath: string) => copyPhotoIntoStore(dataRoot(), filePath))
  ipcMain.handle('photo:importBytes', (_event, bytes: ArrayBuffer, extension: string) =>
    writePhotoBytes(dataRoot(), Buffer.from(bytes), extension || '.jpg')
  )

  ipcMain.handle('backup:export', async () => {
    const result = await dialog.showSaveDialog(mainWindow!, {
      title: 'Export Room Organizer backup',
      defaultPath: 'room-organizer-backup.json',
      filters: [{ name: 'JSON', extensions: ['json'] }]
    })
    if (result.canceled || !result.filePath) return false
    const payload = exportBackup(dataRoot(), loadState(dataRoot()))
    fs.writeFileSync(result.filePath, JSON.stringify(payload), 'utf8')
    return true
  })

  ipcMain.handle('backup:import', async () => {
    const result = await dialog.showOpenDialog(mainWindow!, {
      title: 'Import Room Organizer backup',
      properties: ['openFile'],
      filters: [{ name: 'JSON', extensions: ['json'] }]
    })
    if (result.canceled || result.filePaths.length === 0) return null
    const payload = JSON.parse(fs.readFileSync(result.filePaths[0], 'utf8')) as BackupPayload
    return importBackup(dataRoot(), payload)
  })

  ipcMain.handle('ai:drawers', async (_event, config: VisionConfig, photoPath: string) => {
    const full = photoAbsolutePath(dataRoot(), photoPath)
    const bytes = fs.readFileSync(full)
    const ext = path.extname(full).toLowerCase()
    const mime = ext === '.png' ? 'image/png' : 'image/jpeg'
    return analyzeDrawersFromPhoto(config, bytes.toString('base64'), mime)
  })

  ipcMain.handle('ai:items', async (_event, config: VisionConfig, photoPath: string) => {
    const full = photoAbsolutePath(dataRoot(), photoPath)
    const bytes = fs.readFileSync(full)
    const ext = path.extname(full).toLowerCase()
    const mime = ext === '.png' ? 'image/png' : 'image/jpeg'
    return analyzeItemsFromPhoto(config, bytes.toString('base64'), mime)
  })

  ipcMain.handle('ai:room', async (_event, config: VisionConfig, photoPath: string, storageSummary: string) => {
    const full = photoAbsolutePath(dataRoot(), photoPath)
    const bytes = fs.readFileSync(full)
    const ext = path.extname(full).toLowerCase()
    const mime = ext === '.png' ? 'image/png' : 'image/jpeg'
    return analyzeRoomFromPhoto(config, bytes.toString('base64'), mime, storageSummary)
  })

  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
