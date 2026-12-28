import { generateDrawers } from './drawers'
import { createId, nowIso } from './ids'
import { defaultOrganizerLayout } from './room'
import type { AppState, Compartment, Organizer } from './types'

function labeledDrawers(labels: string[]): Compartment[] {
  return generateDrawers(labels.length).map((drawer, index) => ({
    ...drawer,
    label: labels[index],
    name: `Drawer ${drawer.number} · ${labels[index]}`
  }))
}

const createdStarter: Organizer[] = []

function organizer(
  partial: Omit<
    Organizer,
    'id' | 'createdAt' | 'updatedAt' | 'photoPath' | 'capacity' | 'drawerCount' | 'gridRows' | 'gridCols' | 'x' | 'y' | 'width' | 'height'
  > & {
    capacity?: number
    gridRows?: number | null
    gridCols?: number | null
  }
): Organizer {
  const stamp = nowIso()
  const layout = defaultOrganizerLayout(createdStarter.length, partial.zone, createdStarter)
  const created: Organizer = {
    id: createId('org'),
    photoPath: null,
    capacity: partial.capacity ?? 20,
    drawerCount: partial.compartments.length,
    gridRows: partial.gridRows ?? null,
    gridCols: partial.gridCols ?? null,
    createdAt: stamp,
    updatedAt: stamp,
    ...layout,
    ...partial
  }
  createdStarter.push(created)
  return created
}

export function createStarterOrganizers(): Organizer[] {
  createdStarter.length = 0
  return [
    organizer({
      name: 'Test Bench Caddy',
      type: 'caddy',
      zone: 'Test Bench',
      compartments: labeledDrawers(['Drivers', 'Daily tools', 'Thermal & cleaning']),
      tags: ['tools', 'repair', 'bench', 'thermal', 'cleaning'],
      notes: 'Everyday repair tools that should stay within arm’s reach.',
      capacity: 25
    }),
    organizer({
      name: 'Pegboard Wall',
      type: 'pegboard',
      zone: 'Test Bench',
      compartments: labeledDrawers(['Hanging tools', 'Cables in use']),
      tags: ['tools', 'bench', 'cables'],
      notes: 'Frequently grabbed tools and a few working cables.',
      capacity: 15
    }),
    organizer({
      name: 'Cable Tote',
      type: 'tote',
      zone: 'Test Bench',
      compartments: labeledDrawers(['Power & Display', 'SATA & Data', 'USB leads']),
      tags: ['cables', 'cords', 'display', 'data', 'usb', 'power'],
      notes: 'Working cables sorted by type so the bench stays clear.',
      capacity: 30
    }),
    organizer({
      name: 'Fastener Case',
      type: 'parts-case',
      zone: 'Test Bench',
      compartments: labeledDrawers(['M.2 screws', 'Motherboard / PSU screws', 'Fan screws', 'Standoffs']),
      gridRows: 2,
      gridCols: 2,
      tags: ['fasteners', 'screws', 'tiny', 'standoffs'],
      notes: 'Tiny hardware that disappears if it is not boxed.',
      capacity: 35
    }),
    organizer({
      name: 'Wire Management Bin',
      type: 'storage-bin',
      zone: 'Under Desk',
      compartments: labeledDrawers(['Zip ties', 'Velcro & sleeves', 'Clips & labels']),
      tags: ['wire management', 'ties', 'velcro'],
      notes: 'Ties, sleeves, and labels for clean cable runs.',
      capacity: 20
    }),
    organizer({
      name: 'Adapter Drawer',
      type: 'drawer-tower',
      zone: 'Under Desk',
      compartments: labeledDrawers(['USB dongles', 'Display adapters', 'Hubs & docks']),
      tags: ['adapters', 'dongles', 'usb'],
      notes: 'Dongles and converters used a few times a week.',
      capacity: 20
    }),
    organizer({
      name: 'Parts Drawer Tower',
      type: 'drawer-tower',
      zone: 'Closet',
      compartments: labeledDrawers(['RAM & small boards', 'Fans & coolers', 'Spare parts']),
      tags: ['components', 'boards', 'parts', 'spare parts'],
      notes: 'Occasional components and spare boards.',
      capacity: 15
    }),
    organizer({
      name: 'Drive Storage Bin',
      type: 'storage-bin',
      zone: 'Closet',
      compartments: labeledDrawers(['SSD / NVMe', 'HDD', 'Enclosures']),
      tags: ['storage', 'drives', 'ssd', 'hdd'],
      notes: 'Drives waiting for install, wipe, or return.',
      capacity: 10
    }),
    organizer({
      name: 'Bulk Closet Bin',
      type: 'storage-bin',
      zone: 'Closet',
      compartments: labeledDrawers(['Bulk cables', 'Bulk fasteners']),
      tags: ['bulk', 'cables', 'fasteners', 'storage'],
      notes: 'Overflow stock that should not live on the bench.',
      capacity: 10
    }),
    organizer({
      name: 'Repair Go-Bag',
      type: 'go-bag',
      zone: 'Repair Bag',
      compartments: labeledDrawers(['Tools', 'Dongles', 'Emergency cables']),
      tags: ['grab-and-go', 'tools', 'adapters', 'cables'],
      notes: 'Grab-and-go kit for on-site repairs.',
      capacity: 30
    })
  ]
}

export function applyStarterSetup(state: AppState): AppState {
  if (state.organizers.length > 0) {
    const existingNames = new Set(state.organizers.map((entry) => entry.name.toLowerCase()))
    const extras = createStarterOrganizers().filter((entry) => !existingNames.has(entry.name.toLowerCase()))
    return { ...state, organizers: [...state.organizers, ...extras] }
  }
  return { ...state, organizers: createStarterOrganizers() }
}
