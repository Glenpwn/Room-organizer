import { useState } from 'react'
import { summarizeStorageForScan } from '@shared/ai'
import { formatPlacementSentence, recommendPlacement } from '@shared/placementFeedback'
import { QUICK_PICKS } from '@shared/quickPick'
import { reconcileRoomScanPlacement } from '@shared/roomScan'
import {
  acceptAllSuggestions,
  acceptSuggestion,
  addManualItem,
  addPile,
  addRoomScan,
  addRoomScanItems,
  assignItemByDrop,
  dismissScanItem,
  moveOrganizerOnCanvas,
  resizeOrganizerOnCanvas,
  updateRoomZone
} from '@shared/state'
import type { AppState, Item } from '@shared/types'
import { getApi } from './api'
import PhotoDrop from './PhotoDrop'
import RoomCanvas from './RoomCanvas'
import { visionConfigFromSettings, visionReady } from './vision'

const api = getApi()

interface Props {
  state: AppState
  onChange: (state: AppState) => void
  onStatus: (message: string) => void
  onOpenSettings: () => void
  onCamera: () => void
  expandedBin: string | null
  setExpandedBin: (id: string | null) => void
  draggingItemId: string | null
  setDraggingItemId: (id: string | null) => void
  onScanPhoto: (photoPath: string) => Promise<void>
}

export default function ScanRoom({
  state,
  onChange,
  onStatus,
  onOpenSettings,
  onCamera,
  expandedBin,
  setExpandedBin,
  draggingItemId,
  setDraggingItemId,
  onScanPhoto
}: Props) {
  const latest = state.roomScans[state.roomScans.length - 1] ?? null
  const scanItems = state.items.filter(
    (item) => latest && item.photoPath === latest.photoPath && item.status !== 'stored' && item.status !== 'queued'
  )
  const [manualName, setManualName] = useState('')
  const [seenInRoom, setSeenInRoom] = useState('')

  return (
    <>
      {!visionReady(state.settings) && (
        <div className="banner">
          <span>Room Scan AI is off. Enable xAI, OpenAI, or local Ollama in Settings, or pin spotted items by hand.</span>
          <button className="btn primary" onClick={onOpenSettings}>
            Open Settings
          </button>
        </div>
      )}

      <section className="panel">
        <h3>Scan My Room</h3>
        <p className="muted">Upload or snap a wide photo of the room, desk, bench, floor, or corner. The photo stays visible while you review where each spotted item should go.</p>
        <PhotoDrop
          label="Drop a room photo here"
          hint="Wide shots work best: desk, test bench, floor pile, or a whole corner."
          onPhotos={async (paths) => {
            if (paths[0]) await onScanPhoto(paths[0])
          }}
          onCamera={onCamera}
        />
      </section>

      {latest && (
        <div className="scan-layout">
          <section className="panel">
            <h3>Room photo</h3>
            <img className="photo tall" src={api.photoUrl(latest.photoPath)} alt="Room scan" />
          </section>
          <section className="panel">
            <h3>Pin a spotted item</h3>
            <p className="muted">Works offline. Name what you see and where it sits in the photo.</p>
            <label>
              Item name
              <input value={manualName} onChange={(event) => setManualName(event.target.value)} />
            </label>
            <label>
              Seen in room
              <input
                value={seenInRoom}
                placeholder="front-left of desk"
                onChange={(event) => setSeenInRoom(event.target.value)}
              />
            </label>
            <div className="quick-picks" style={{ marginTop: 10 }}>
              {QUICK_PICKS.slice(0, 8).map((pick) => (
                <button
                  key={pick.name}
                  className="chip"
                  onClick={() => {
                    const pile = state.piles.find((entry) => entry.photoPath === latest.photoPath)
                    onChange(
                      addManualItem(state, {
                        name: pick.name,
                        identification: pick.identification,
                        category: pick.category,
                        usage: pick.usage,
                        seenInRoom: seenInRoom || 'in the room photo',
                        photoPath: latest.photoPath,
                        pileId: pile?.id ?? null
                      })
                    )
                  }}
                >
                  {pick.name}
                </button>
              ))}
            </div>
            <button
              className="btn primary"
              style={{ marginTop: 10 }}
              onClick={() => {
                if (!manualName.trim()) return
                const pile = state.piles.find((entry) => entry.photoPath === latest.photoPath)
                onChange(
                  addManualItem(state, {
                    name: manualName,
                    seenInRoom: seenInRoom || 'in the room photo',
                    photoPath: latest.photoPath,
                    pileId: pile?.id ?? null
                  })
                )
                setManualName('')
              }}
            >
              Add spotted item
            </button>
          </section>
        </div>
      )}

      {scanItems.length > 0 && (
        <>
          <div className="row">
            <button className="btn good" onClick={() => onChange(acceptAllSuggestions(state))}>
              Accept All Recommendations
            </button>
          </div>
          <div className="grid items">
            {scanItems.map((item) => (
              <ScanItemCard
                key={item.id}
                item={item}
                state={state}
                onChange={onChange}
                onDragStart={() => setDraggingItemId(item.id)}
                onDragEnd={() => setDraggingItemId(null)}
              />
            ))}
          </div>
        </>
      )}

      {latest && (
        <section className="panel">
          <RoomCanvas
            organizers={state.organizers}
            zones={state.roomZones}
            items={state.items}
            suggestions={state.suggestions}
            draggingItemId={draggingItemId}
            expandedId={expandedBin}
            onExpand={setExpandedBin}
            onMoveBin={(id, x, y) => onChange(moveOrganizerOnCanvas(state, id, x, y))}
            onResizeBin={(id, width, height) => onChange(resizeOrganizerOnCanvas(state, id, width, height))}
            onRenameZone={(id, name) => onChange(updateRoomZone(state, id, { name }))}
            onDropItem={(itemId, organizerId, compartmentId) => {
              onChange(assignItemByDrop(state, itemId, organizerId, compartmentId))
              setDraggingItemId(null)
            }}
          />
        </section>
      )}
    </>
  )
}

export async function ingestRoomScan(
  state: AppState,
  photoPath: string,
  onStatus: (message: string) => void
): Promise<AppState> {
  let next = addRoomScan(state, photoPath)
  next = addPile(next, { name: `Room scan ${next.roomScans.length}`, photoPath, location: 'Room scan' })
  const pile = next.piles[next.piles.length - 1]
  if (!visionReady(next.settings)) return next
  try {
    const spotted = await api.analyzeRoom(
      visionConfigFromSettings(next.settings),
      photoPath,
      summarizeStorageForScan(next.organizers)
    )
    if (spotted.length === 0) {
      onStatus('The room scan did not return any items. Pin what you see by hand.')
      return next
    }
    next = addRoomScanItems(next, photoPath, pile.id, spotted)
    for (const item of next.items.filter((entry) => entry.pileId === pile.id)) {
      const spottedMatch = spotted.find((entry) => entry.name === item.name)
      if (!spottedMatch) continue
      const reconciled = reconcileRoomScanPlacement(spottedMatch, item, next.organizers, next.rules)
      if (reconciled.usedModelHint && reconciled.feedback.suggestion) {
        next = {
          ...next,
          suggestions: next.suggestions.map((suggestion) =>
            suggestion.itemId === item.id ? reconciled.feedback.suggestion! : suggestion
          )
        }
      }
    }
  } catch (error) {
    onStatus(error instanceof Error ? error.message : 'Room scan failed. Pin spotted items by hand.')
  }
  return next
}

function ScanItemCard({
  item,
  state,
  onChange,
  onDragStart,
  onDragEnd
}: {
  item: Item
  state: AppState
  onChange: (state: AppState) => void
  onDragStart: () => void
  onDragEnd: () => void
}) {
  const feedback = recommendPlacement(item, state.organizers, state.rules)
  return (
    <article
      className="panel item-card drag-card"
      draggable
      onDragStart={(event) => {
        event.dataTransfer.setData('text/item-id', item.id)
        event.dataTransfer.effectAllowed = 'move'
        onDragStart()
      }}
      onDragEnd={onDragEnd}
    >
      <strong>{item.name}</strong>
      {item.seenInRoom && <p className="muted">Seen: {item.seenInRoom}</p>}
      {item.identification && <p>{item.identification}</p>}
      <div className="suggestion">
        <strong>{feedback.headline}</strong>
        <p className="muted">{formatPlacementSentence(feedback)}</p>
      </div>
      <div className="row">
        <button className="btn good" onClick={() => onChange(acceptSuggestion(state, item.id))} disabled={!feedback.suggestion}>
          Accept & Queue
        </button>
        <button className="btn" onClick={() => onChange(dismissScanItem(state, item.id))}>
          Dismiss
        </button>
      </div>
    </article>
  )
}
