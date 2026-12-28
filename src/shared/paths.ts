import os from 'os'
import path from 'path'

export function getDefaultAppDataDir(env: NodeJS.ProcessEnv = process.env, platform = process.platform): string {
  if (env.ROOM_ORGANIZER_DATA_DIR) {
    return env.ROOM_ORGANIZER_DATA_DIR
  }
  if (platform === 'win32') {
    const appData = env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming')
    return path.join(appData, 'RoomOrganizer')
  }
  if (platform === 'darwin') {
    return path.join(os.homedir(), 'Library', 'Application Support', 'RoomOrganizer')
  }
  const xdg = env.XDG_DATA_HOME || path.join(os.homedir(), '.local', 'share')
  return path.join(xdg, 'RoomOrganizer')
}
