import { describe, expect, it } from 'vitest'
import { createEmptyState } from '../src/shared/emptyState'
import {
  acceptSuggestion,
  addBrainDump,
  completeOrganizeTask,
  loadStarter,
  skipOrganizeTask
} from '../src/shared/state'
import { currentTask, describeTask, filterTasks, pendingTasks, skipTask } from '../src/shared/taskQueue'

describe('put-away task queue', () => {
  function seeded() {
    let state = loadStarter(createEmptyState())
    state = addBrainDump(state, 'SATA cables, zip ties, thermal paste')
    for (const item of state.items) {
      state = acceptSuggestion(state, item.id)
    }
    return state
  }

  it('creates one pending task per accepted item', () => {
    const state = seeded()
    expect(pendingTasks(state.tasks)).toHaveLength(3)
    expect(describeTask(state.tasks[0], state.items, state.organizers, state.piles)).toMatch(/Move /)
  })

  it('advances immediately when a task is done', () => {
    const state = seeded()
    const first = currentTask(state.tasks)!
    const next = completeOrganizeTask(state, first.id)
    expect(next.items.find((item) => item.id === first.itemId)?.status).toBe('stored')
    expect(currentTask(next.tasks)?.id).not.toBe(first.id)
    expect(pendingTasks(next.tasks)).toHaveLength(2)
  })

  it('rotates skipped tasks to the back of the queue', () => {
    const state = seeded()
    const first = currentTask(state.tasks)!
    const skipped = skipOrganizeTask(state, first.id)
    expect(currentTask(skipped.tasks)?.id).not.toBe(first.id)
    expect(pendingTasks(skipped.tasks).at(-1)?.id).toBe(first.id)
    expect(skipTask(state.tasks, first.id).find((task) => task.id === first.id)?.skipCount).toBe(1)
  })

  it('filters cord and wire tasks', () => {
    const state = seeded()
    const cords = filterTasks(state.tasks, state.items, state.organizers, state.piles, 'cords-wire')
    expect(cords.length).toBeGreaterThan(0)
    expect(cords.every((task) => {
      const item = state.items.find((entry) => entry.id === task.itemId)
      return /sata|zip|cable|tie/i.test(item?.name ?? '')
    })).toBe(true)
  })
})
