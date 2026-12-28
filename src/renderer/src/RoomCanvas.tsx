import { useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { drawerDisplayName } from '@shared/drawers'
import { ROOM_HEIGHT, ROOM_WIDTH } from '@shared/room'
import type { Item, Organizer, PlacementSuggestion, RoomZone } from '@shared/types'
import { getApi } from './api'

const api = getApi()

interface Props {
  organizers: Organizer[]
  zones: RoomZone[]
  items: Item[]
  suggestions: PlacementSuggestion[]
  draggingItemId: string | null
  expandedId: string | null
  onExpand: (organizerId: string | null) => void
  onMoveBin: (organizerId: string, x: number, y: number) => void
  onResizeBin: (organizerId: string, width: number, height: number) => void
  onRenameZone: (zoneId: string, name: string) => void
  onDropItem: (itemId: string, organizerId: string, compartmentId: string | null) => void
}

export default function RoomCanvas({
  organizers,
  zones,
  items,
  suggestions,
  draggingItemId,
  expandedId,
  onExpand,
  onMoveBin,
  onResizeBin,
  onRenameZone,
  onDropItem
}: Props) {
  const canvasRef = useRef<HTMLDivElement>(null)
  const [hoverTarget, setHoverTarget] = useState<{ organizerId: string; compartmentId: string | null } | null>(null)
  const dragBin = useRef<{ id: string; offsetX: number; offsetY: number; moved: boolean } | null>(null)
  const resizeBin = useRef<{ id: string; startX: number; startY: number; width: number; height: number } | null>(null)

  const recommended = useMemo(() => {
    if (!draggingItemId) return null
    return suggestions.find((entry) => entry.itemId === draggingItemId) ?? null
  }, [draggingItemId, suggestions])

  const pointFromEvent = (event: ReactPointerEvent | PointerEvent) => {
    const rect = canvasRef.current?.getBoundingClientRect()
    if (!rect) return { x: 0, y: 0 }
    return { x: event.clientX - rect.left, y: event.clientY - rect.top }
  }

  return (
    <div className="room-shell">
      <div className="room-toolbar">
        <strong>Room layout</strong>
        <span className="muted">Drag bins into place. Drop items onto a bin or an open drawer.</span>
      </div>
      <div
        ref={canvasRef}
        className={`room-canvas ${draggingItemId ? 'dropping' : ''}`}
        style={{ width: ROOM_WIDTH, height: ROOM_HEIGHT }}
        onPointerMove={(event) => {
          if (dragBin.current) {
            const point = pointFromEvent(event)
            if (Math.abs(point.x - (organizers.find((bin) => bin.id === dragBin.current?.id)?.x ?? 0) - dragBin.current.offsetX) > 3 ||
                Math.abs(point.y - (organizers.find((bin) => bin.id === dragBin.current?.id)?.y ?? 0) - dragBin.current.offsetY) > 3) {
              dragBin.current.moved = true
            }
            onMoveBin(dragBin.current.id, point.x - dragBin.current.offsetX, point.y - dragBin.current.offsetY)
          }
          if (resizeBin.current) {
            const dx = event.clientX - resizeBin.current.startX
            const dy = event.clientY - resizeBin.current.startY
            onResizeBin(resizeBin.current.id, resizeBin.current.width + dx, resizeBin.current.height + dy)
          }
        }}
        onPointerUp={() => {
          if (dragBin.current && !dragBin.current.moved) {
            onExpand(expandedId === dragBin.current.id ? null : dragBin.current.id)
          }
          dragBin.current = null
          resizeBin.current = null
        }}
        onPointerLeave={() => {
          dragBin.current = null
          resizeBin.current = null
        }}
      >
        {zones.map((zone) => (
          <div
            key={zone.id}
            className="room-zone"
            style={{ left: zone.x, top: zone.y, width: zone.width, height: zone.height }}
          >
            <input
              className="zone-label"
              value={zone.name}
              onChange={(event) => onRenameZone(zone.id, event.target.value)}
            />
          </div>
        ))}

        {organizers.map((organizer) => {
          const recommendedBin = recommended?.organizerId === organizer.id
          const expanded = expandedId === organizer.id
          const stored = items.filter((item) => item.organizerId === organizer.id)
          return (
            <div
              key={organizer.id}
              className={`room-bin ${recommendedBin ? 'recommended' : ''} ${hoverTarget?.organizerId === organizer.id ? 'hover' : ''} ${expanded ? 'expanded' : ''}`}
              style={{
                left: organizer.x,
                top: organizer.y,
                width: organizer.width,
                height: expanded ? 'auto' : organizer.height,
                minHeight: expanded ? 88 + organizer.compartments.length * 58 : organizer.height,
                zIndex: expanded ? 20 : 2
              }}
              onPointerDown={(event) => {
                if ((event.target as HTMLElement).closest('input, .drawer-drop, .resize-handle')) return
                const point = pointFromEvent(event)
                dragBin.current = { id: organizer.id, offsetX: point.x - organizer.x, offsetY: point.y - organizer.y, moved: false }
                ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
              }}
              onDragOver={(event) => {
                event.preventDefault()
                setHoverTarget({ organizerId: organizer.id, compartmentId: null })
              }}
              onDrop={(event) => {
                event.preventDefault()
                const itemId = event.dataTransfer.getData('text/item-id') || draggingItemId
                if (itemId) onDropItem(itemId, organizer.id, null)
                setHoverTarget(null)
              }}
            >
              {recommendedBin && <div className="rec-badge">Recommended — {recommended?.reason.split(' · ')[0]}</div>}
              <div className="bin-hit">
                {organizer.photoPath ? (
                  <img src={api.photoUrl(organizer.photoPath)} alt="" />
                ) : (
                  <div className="bin-icon">{organizer.type.slice(0, 1).toUpperCase()}</div>
                )}
                <div>
                  <strong>{organizer.name}</strong>
                  <span>
                    {organizer.drawerCount} drawers · {organizer.capacity}% full
                  </span>
                </div>
              </div>
              {expanded && (
                <div className="drawer-preview">
                  {organizer.compartments.map((compartment) => {
                    const recommendedDrawer = recommendedBin && recommended?.compartmentId === compartment.id
                    const contents = stored.filter((item) => item.compartmentId === compartment.id)
                    return (
                      <div
                        key={compartment.id}
                        className={`drawer-drop ${recommendedDrawer ? 'recommended' : ''}`}
                        onDragOver={(event) => {
                          event.preventDefault()
                          event.stopPropagation()
                          setHoverTarget({ organizerId: organizer.id, compartmentId: compartment.id })
                        }}
                        onDrop={(event) => {
                          event.preventDefault()
                          event.stopPropagation()
                          const itemId = event.dataTransfer.getData('text/item-id') || draggingItemId
                          if (itemId) onDropItem(itemId, organizer.id, compartment.id)
                          setHoverTarget(null)
                        }}
                      >
                        <strong>{drawerDisplayName(compartment)}</strong>
                        <span>{contents.length ? contents.map((item) => item.name).join(', ') : 'Empty'}</span>
                      </div>
                    )
                  })}
                </div>
              )}
              <button
                className="resize-handle"
                onPointerDown={(event) => {
                  event.stopPropagation()
                  resizeBin.current = {
                    id: organizer.id,
                    startX: event.clientX,
                    startY: event.clientY,
                    width: organizer.width,
                    height: organizer.height
                  }
                }}
              />
            </div>
          )
        })}
      </div>
    </div>
  )
}
