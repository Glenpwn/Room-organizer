import { drawerDisplayName } from './drawers'
import { isCordOrWire } from './taxonomy'
import { createId, nowIso } from './ids'
import type { Item, OrganizeTask, Organizer, Pile, TaskFilter } from './types'

export function createTaskForItem(item: Item): OrganizeTask | null {
  if (!item.organizerId) return null
  return {
    id: createId('task'),
    itemId: item.id,
    sourcePileId: item.pileId,
    destOrganizerId: item.organizerId,
    destCompartmentId: item.compartmentId,
    status: 'pending',
    skipCount: 0,
    createdAt: nowIso(),
    completedAt: null
  }
}

export function pendingTasks(tasks: OrganizeTask[]): OrganizeTask[] {
  return tasks.filter((task) => task.status === 'pending')
}

export function currentTask(tasks: OrganizeTask[]): OrganizeTask | null {
  return pendingTasks(tasks)[0] ?? null
}

export function completeTask(tasks: OrganizeTask[], taskId: string): OrganizeTask[] {
  return tasks.map((task) =>
    task.id === taskId ? { ...task, status: 'done', completedAt: nowIso() } : task
  )
}

export function skipTask(tasks: OrganizeTask[], taskId: string): OrganizeTask[] {
  const target = tasks.find((task) => task.id === taskId)
  if (!target || target.status !== 'pending') return tasks
  const rest = tasks.filter((task) => task.id !== taskId)
  const pending = rest.filter((task) => task.status === 'pending')
  const done = rest.filter((task) => task.status === 'done')
  return [...pending, { ...target, skipCount: target.skipCount + 1 }, ...done]
}

export function changeTaskDestination(
  tasks: OrganizeTask[],
  taskId: string,
  organizerId: string,
  compartmentId: string | null
): OrganizeTask[] {
  return tasks.map((task) =>
    task.id === taskId
      ? { ...task, destOrganizerId: organizerId, destCompartmentId: compartmentId }
      : task
  )
}

export function filterTasks(
  tasks: OrganizeTask[],
  items: Item[],
  organizers: Organizer[],
  piles: Pile[],
  filter: TaskFilter,
  pileId: string | null = null
): OrganizeTask[] {
  const pending = pendingTasks(tasks)
  return pending.filter((task) => {
    const item = items.find((entry) => entry.id === task.itemId)
    const organizer = organizers.find((entry) => entry.id === task.destOrganizerId)
    if (!item) return false

    if (filter === 'quick-wins') {
      return item.quantity <= 5 || item.name.split(' ').length <= 3
    }
    if (filter === 'cords-wire') {
      return isCordOrWire(item.category, item.name)
    }
    if (filter === 'test-bench') {
      return (organizer?.zone ?? '').toLowerCase().includes('test bench')
    }
    if (filter === 'pile') {
      if (!pileId) return true
      return task.sourcePileId === pileId || piles.some((pile) => pile.id === pileId && item.pileId === pile.id)
    }
    return true
  })
}

export function describeTask(
  task: OrganizeTask,
  items: Item[],
  organizers: Organizer[],
  piles: Pile[]
): string {
  const item = items.find((entry) => entry.id === task.itemId)
  const organizer = organizers.find((entry) => entry.id === task.destOrganizerId)
  const pile = piles.find((entry) => entry.id === task.sourcePileId)
  const compartment = organizer?.compartments.find((entry) => entry.id === task.destCompartmentId)
  const qty = item && item.quantity > 1 ? `${item.quantity} × ` : ''
  const source = item?.seenInRoom?.trim() || pile?.name || 'unsorted items'
  const dest = compartment
    ? `${organizer?.name ?? 'organizer'} (${drawerDisplayName(compartment)})`
    : organizer?.name ?? 'organizer'
  return `Move ${qty}${item?.name ?? 'item'} from ${source} → ${dest}`
}

export function queueProgress(tasks: OrganizeTask[]): { done: number; remaining: number; total: number } {
  const done = tasks.filter((task) => task.status === 'done').length
  const remaining = tasks.filter((task) => task.status === 'pending').length
  return { done, remaining, total: done + remaining }
}
