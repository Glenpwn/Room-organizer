import { createId } from './ids'
import type { Compartment, DrawerSize, Organizer } from './types'

export function drawerDisplayName(compartment: Compartment): string {
  const label = compartment.label.trim()
  if (label) return `Drawer ${compartment.number} · ${label}`
  if (compartment.name.trim() && compartment.name !== `Drawer ${compartment.number}`) {
    return compartment.name
  }
  return `Drawer ${compartment.number}`
}

export function generateDrawers(
  count: number,
  options?: {
    rows?: number | null
    cols?: number | null
    existing?: Compartment[]
    defaultSize?: DrawerSize
  }
): Compartment[] {
  const safeCount = Math.max(0, Math.min(96, Math.floor(count) || 0))
  const rows = options?.rows && options.rows > 0 ? Math.floor(options.rows) : null
  const cols = options?.cols && options.cols > 0 ? Math.floor(options.cols) : null
  const existing = options?.existing ?? []
  const defaultSize = options?.defaultSize ?? 'medium'
  const drawers: Compartment[] = []

  for (let index = 0; index < safeCount; index += 1) {
    const number = index + 1
    const previous = existing.find((entry) => entry.number === number) ?? existing[index]
    const row = rows && cols ? Math.floor(index / cols) + 1 : previous?.row ?? null
    const col = rows && cols ? (index % cols) + 1 : previous?.col ?? null
    drawers.push({
      id: previous?.id ?? createId('cmp'),
      number,
      name: previous?.label?.trim()
        ? `Drawer ${number} · ${previous.label.trim()}`
        : previous?.name && previous.number === number
          ? previous.name
          : `Drawer ${number}`,
      label: previous?.label ?? '',
      size: previous?.size ?? defaultSize,
      row: rows && cols && row && row <= rows ? row : row,
      col
    })
  }

  return drawers
}

export function applyDrawerLayout(
  organizer: Organizer,
  drawerCount: number,
  gridRows: number | null,
  gridCols: number | null
): Organizer {
  const rows = gridRows && gridRows > 0 ? gridRows : null
  const cols = gridCols && gridCols > 0 ? gridCols : null
  const count = rows && cols ? rows * cols : drawerCount
  return {
    ...organizer,
    drawerCount: count,
    gridRows: rows,
    gridCols: cols,
    compartments: generateDrawers(count, {
      rows,
      cols,
      existing: organizer.compartments
    }),
    updatedAt: new Date().toISOString()
  }
}

export function updateDrawer(
  organizer: Organizer,
  compartmentId: string,
  patch: Partial<Pick<Compartment, 'label' | 'size' | 'name'>>
): Organizer {
  return {
    ...organizer,
    compartments: organizer.compartments.map((compartment) => {
      if (compartment.id !== compartmentId) return compartment
      const next = { ...compartment, ...patch }
      next.name = next.label.trim() ? `Drawer ${next.number} · ${next.label.trim()}` : `Drawer ${next.number}`
      return next
    }),
    updatedAt: new Date().toISOString()
  }
}

export function guessGrid(count: number): { rows: number; cols: number } | null {
  if (count <= 1) return null
  const root = Math.round(Math.sqrt(count))
  for (let cols = Math.max(root, Math.ceil(count / root)); cols >= 1; cols -= 1) {
    if (count % cols === 0) {
      const rows = count / cols
      if (cols >= rows) return { rows, cols }
    }
  }
  for (let cols = root; cols >= 1; cols -= 1) {
    if (count % cols === 0) {
      return { rows: count / cols, cols }
    }
  }
  return { rows: 1, cols: count }
}
