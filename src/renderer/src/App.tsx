import { useEffect, useMemo, useState } from 'react'
import { isVisionConfigured } from '@shared/ai'
import { CATEGORIES } from '@shared/taxonomy'
import { drawerDisplayName } from '@shared/drawers'
import { createEmptyState } from '@shared/emptyState'
import { formatPlacementSentence, recommendPlacement } from '@shared/placementFeedback'
import { QUICK_PICKS } from '@shared/quickPick'
import { searchAll } from '@shared/search'
import {
  acceptSuggestion,
  addBrainDump,
  addIdentifiedItems,
  addManualItem,
  addOrganizer,
  addPile,
  addRoomZone,
  assignItemByDrop,
  changeOrganizeDestination,
  completeOrganizeTask,
  deleteItem,
  deleteOrganizer,
  loadStarter,
  markStorageMapped,
  moveOrganizerOnCanvas,
  overridePlacement,
  patchDrawer,
  resizeOrganizerOnCanvas,
  setOrganizerDrawers,
  skipOrganizeTask,
  updateItem,
  updateOrganizer,
  updateRoomZone,
  updateSettings
} from '@shared/state'
import { describeTask, filterTasks, pendingTasks, queueProgress } from '@shared/taskQueue'
import {
  DEFAULT_ZONES,
  DRAWER_SIZES,
  ORGANIZER_TYPES,
  USAGE_OPTIONS,
  type AppState,
  type Item,
  type Organizer,
  type OrganizerType,
  type TaskFilter,
  type UsageFrequency,
  type WorkflowStep
} from '@shared/types'
import { getApi } from './api'
import PhotoDrop from './PhotoDrop'
import RoomCanvas from './RoomCanvas'
import ScanRoom, { ingestRoomScan } from './ScanRoom'
import { visionConfigFromSettings, visionReady } from './vision'
import WebcamCapture from './WebcamCapture'

const api = getApi()

export default function App() {
  const [state, setState] = useState<AppState>(createEmptyState())
  const [ready, setReady] = useState(false)
  const [step, setStep] = useState<WorkflowStep>('map')
  const [cameraFor, setCameraFor] = useState<'bin' | 'item' | 'room' | null>(null)
  const [query, setQuery] = useState('')
  const [dump, setDump] = useState('')
  const [filter, setFilter] = useState<TaskFilter>('all')
  const [pileFilter, setPileFilter] = useState('')
  const [status, setStatus] = useState('')
  const [dataPath, setDataPath] = useState('')
  const [expandedBin, setExpandedBin] = useState<string | null>(null)
  const [draggingItemId, setDraggingItemId] = useState<string | null>(null)
  const [manualBin, setManualBin] = useState({
    name: '',
    type: 'drawer-tower' as OrganizerType,
    zone: 'Test Bench',
    drawerCount: 4,
    rows: 2,
    cols: 2
  })
  const [manualItem, setManualItem] = useState({
    name: '',
    category: 'Uncategorized',
    usage: 'occasional' as UsageFrequency,
    quantity: 1
  })

  useEffect(() => {
    api.loadState().then((loaded) => {
      setState(loaded)
      setStep(loaded.settings.storageMapped ? 'upload' : 'map')
      setReady(true)
    })
    api.getDataPath().then(setDataPath)
  }, [])

  useEffect(() => {
    document.documentElement.dataset.theme = state.settings.theme
    if (ready) void api.saveState(state)
  }, [state, ready])

  const persist = (next: AppState) => setState(next)
  const hits = useMemo(() => searchAll(state, query), [state, query])
  const pending = pendingTasks(state.tasks)
  const visibleTasks = filterTasks(state.tasks, state.items, state.organizers, state.piles, filter, pileFilter || null)
  const current = visibleTasks[0] ?? pending[0] ?? null
  const progress = queueProgress(state.tasks)
  const openItems = state.items.filter((item) => item.status !== 'stored' && item.status !== 'queued')

  const addBinPhotos = (photoPaths: string[]) => {
    let next = state
    photoPaths.forEach((photoPath) => {
      next = addOrganizer(next, {
        name: `Storage bin ${next.organizers.length + 1}`,
        photoPath,
        drawerCount: 1,
        zone: 'Storage'
      })
    })
    persist(next)
  }

  const addItemPhotos = async (photoPaths: string[]) => {
    let next = state
    for (const photoPath of photoPaths) {
      const pileState = addPile(next, { name: `Item photo ${next.piles.length + 1}`, photoPath })
      const pile = pileState.piles[pileState.piles.length - 1]
      if (visionReady(next.settings)) {
        try {
          const identified = await api.analyzeItems(visionConfigFromSettings(next.settings), photoPath)
          next = addIdentifiedItems(pileState, photoPath, pile.id, identified)
          continue
        } catch (error) {
          setStatus(error instanceof Error ? error.message : 'Vision lookup failed. Split the photo with Quick-Pick.')
        }
      }
      next = addManualItem(pileState, { photoPath, pileId: pile.id, name: 'Unnamed item' })
    }
    persist(next)
  }

  if (!ready) return <div className="content">Loading Room Organizer…</div>

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">▣</div>
          <div>
            <h1>Room Organizer</h1>
            <span>PC repair storage</span>
          </div>
        </div>
        <nav className="nav">
          <NavButton n="1" label="Map Storage" active={step === 'map'} onClick={() => setStep('map')} />
          <NavButton n="2" label="Upload Items" active={step === 'upload'} onClick={() => setStep('upload')} />
          <NavButton n="◉" label="Scan Room" active={step === 'scan'} onClick={() => setStep('scan')} />
          <NavButton n="3" label="Put Away" active={step === 'putaway'} onClick={() => setStep('putaway')} />
          <NavButton n="⌕" label="Find Anything" active={step === 'find'} onClick={() => setStep('find')} />
          <NavButton n="⚙" label="Settings" active={step === 'settings'} onClick={() => setStep('settings')} />
        </nav>
        <div className="sidebar-foot">
          <span className="faint">Map storage, then put one item away at a time.</span>
        </div>
      </aside>

      <div className="main">
        <header className="topbar">
          <div>
            <h2>{titleFor(step)}</h2>
            <p>{subtitleFor(step)}</p>
          </div>
          <button
            className="btn"
            onClick={() => persist(updateSettings(state, { theme: state.settings.theme === 'dark' ? 'light' : 'dark' }))}
          >
            {state.settings.theme === 'dark' ? 'Light mode' : 'Dark mode'}
          </button>
        </header>

        <main className="content">
          {status && (
            <div className="banner">
              <span>{status}</span>
              <button className="btn" onClick={() => setStatus('')}>
                Dismiss
              </button>
            </div>
          )}

          {step === 'map' && (
            <>
              <div className="choice-grid">
                <section className="choice">
                  <strong>Take / upload bin photo</strong>
                  <p className="muted">Photograph each tower, bin, case, or bag. Then set the drawer count.</p>
                  <PhotoDrop
                    multiple
                    label="Drop bin photos here"
                    hint="Files, drag-and-drop, or camera."
                    onPhotos={addBinPhotos}
                    onCamera={() => setCameraFor('bin')}
                  />
                </section>
                <section className="choice">
                  <strong>Add storage manually</strong>
                  <p className="muted">Name the bin, choose a zone, and set drawers even if you have no photo yet.</p>
                  <div className="fields">
                    <label>
                      Name
                      <input value={manualBin.name} onChange={(event) => setManualBin({ ...manualBin, name: event.target.value })} />
                    </label>
                    <label>
                      Zone
                      <input
                        list="zones"
                        value={manualBin.zone}
                        onChange={(event) => setManualBin({ ...manualBin, zone: event.target.value })}
                      />
                    </label>
                    <label>
                      Type
                      <select
                        value={manualBin.type}
                        onChange={(event) => setManualBin({ ...manualBin, type: event.target.value as OrganizerType })}
                      >
                        {ORGANIZER_TYPES.map((type) => (
                          <option key={type.value} value={type.value}>
                            {type.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Drawers
                      <input
                        type="number"
                        min={1}
                        value={manualBin.drawerCount}
                        onChange={(event) => setManualBin({ ...manualBin, drawerCount: Number(event.target.value) || 1 })}
                      />
                    </label>
                    <label>
                      Rows
                      <input
                        type="number"
                        min={0}
                        value={manualBin.rows}
                        onChange={(event) => setManualBin({ ...manualBin, rows: Number(event.target.value) || 0 })}
                      />
                    </label>
                    <label>
                      Columns
                      <input
                        type="number"
                        min={0}
                        value={manualBin.cols}
                        onChange={(event) => setManualBin({ ...manualBin, cols: Number(event.target.value) || 0 })}
                      />
                    </label>
                  </div>
                  <button
                    className="btn primary"
                    onClick={() => {
                      persist(
                        addOrganizer(state, {
                          name: manualBin.name || `Storage bin ${state.organizers.length + 1}`,
                          type: manualBin.type,
                          zone: manualBin.zone,
                          drawerCount: manualBin.drawerCount,
                          gridRows: manualBin.rows || null,
                          gridCols: manualBin.cols || null
                        })
                      )
                      setManualBin({ name: '', type: 'drawer-tower', zone: 'Test Bench', drawerCount: 4, rows: 2, cols: 2 })
                    }}
                  >
                    Add storage bin
                  </button>
                </section>
              </div>

              <div className="row">
                <button className="btn" onClick={() => persist(loadStarter(state))}>
                  Load PC Repair Starter Setup
                </button>
                <button className="btn" onClick={() => persist(addRoomZone(state, 'New zone'))}>
                  Add room zone
                </button>
              </div>

              <section className="panel">
                <RoomCanvas
                  organizers={state.organizers}
                  zones={state.roomZones}
                  items={state.items}
                  suggestions={state.suggestions}
                  draggingItemId={null}
                  expandedId={expandedBin}
                  onExpand={setExpandedBin}
                  onMoveBin={(id, x, y) => persist(moveOrganizerOnCanvas(state, id, x, y))}
                  onResizeBin={(id, width, height) => persist(resizeOrganizerOnCanvas(state, id, width, height))}
                  onRenameZone={(id, name) => persist(updateRoomZone(state, id, { name }))}
                  onDropItem={() => undefined}
                />
              </section>

              {state.organizers.length === 0 ? (
                <div className="panel empty">
                  <h3>Your room is still empty</h3>
                  <p>Add the first bin by photo or by hand. Each one appears on the room canvas.</p>
                </div>
              ) : (
                <div className="grid bins">
                  {state.organizers.map((organizer) => (
                    <BinCard key={organizer.id} organizer={organizer} state={state} onChange={persist} onStatus={setStatus} />
                  ))}
                </div>
              )}

              {state.organizers.length > 0 && (
                <button
                  className="btn primary big"
                  onClick={() => {
                    persist(markStorageMapped(state, true))
                    setStep('upload')
                  }}
                >
                  All my storage is mapped → Next: Upload Items
                </button>
              )}
            </>
          )}

          {step === 'upload' && (
            <>
              {!visionReady(state.settings) && (
                <div className="banner">
                  <span>Photo identification is off. Turn on xAI, OpenAI, or local Ollama in Settings, or use Quick-Pick below.</span>
                  <button className="btn primary" onClick={() => setStep('settings')}>
                    Open Settings
                  </button>
                </div>
              )}

              <div className="choice-grid">
                <section className="choice">
                  <strong>Take / upload item photo</strong>
                  <p className="muted">One item or a whole pile. Each photo can become one or more item cards.</p>
                  <PhotoDrop
                    multiple
                    label="Drop item photos here"
                    hint="Single item or multiple items in one shot."
                    onPhotos={addItemPhotos}
                    onCamera={() => setCameraFor('item')}
                  />
                </section>
                <section className="choice">
                  <strong>Add item manually</strong>
                  <p className="muted">Type what you have if you already know the name.</p>
                  <label>
                    Name
                    <input value={manualItem.name} onChange={(event) => setManualItem({ ...manualItem, name: event.target.value })} />
                  </label>
                  <div className="fields">
                    <label>
                      Category
                      <select
                        value={manualItem.category}
                        onChange={(event) => setManualItem({ ...manualItem, category: event.target.value })}
                      >
                        {[...CATEGORIES.map((category) => category.name), 'Uncategorized'].map((name) => (
                          <option key={name}>{name}</option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Quantity
                      <input
                        type="number"
                        min={1}
                        value={manualItem.quantity}
                        onChange={(event) => setManualItem({ ...manualItem, quantity: Number(event.target.value) || 1 })}
                      />
                    </label>
                  </div>
                  <button
                    className="btn primary"
                    onClick={() => {
                      persist(addManualItem(state, manualItem))
                      setManualItem({ ...manualItem, name: '' })
                    }}
                  >
                    Add item
                  </button>
                </section>
              </div>

              <section className="panel">
                <h3>PC Repair & Cable Quick-Pick</h3>
                <p className="muted">Works offline. Click a reference item to add it, or use it to split a multi-item photo.</p>
                <div className="quick-picks">
                  {QUICK_PICKS.map((pick) => (
                    <button
                      key={pick.name}
                      className="chip"
                      title={pick.identification}
                      onClick={() => {
                        persist(
                          addManualItem(state, {
                            name: pick.name,
                            identification: pick.identification,
                            category: pick.category,
                            usage: pick.usage
                          })
                        )
                        window.setTimeout(() => document.getElementById('waiting-items')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50)
                      }}
                    >
                      {pick.name}
                    </button>
                  ))}
                </div>
              </section>

              <section className="panel">
                <h3>Quick text entry</h3>
                <textarea
                  rows={3}
                  value={dump}
                  onChange={(event) => setDump(event.target.value)}
                  placeholder="SATA cables, 100 zip ties, M.2 screws"
                />
                <button
                  className="btn"
                  style={{ marginTop: 8 }}
                  onClick={() => {
                    persist(addBrainDump(state, dump))
                    setDump('')
                  }}
                >
                  Add typed items
                </button>
              </section>

              <div className="upload-workspace">
                <div id="waiting-items">
                  {openItems.length === 0 ? (
                    <div className="panel empty">
                      <h3>No items waiting</h3>
                      <p>Upload a photo, add an item by hand, or use Quick-Pick. Then drag each card onto a bin.</p>
                    </div>
                  ) : (
                    <div className="grid items">
                      {openItems.map((item) => (
                        <ItemCard
                          key={item.id}
                          item={item}
                          state={state}
                          onChange={persist}
                          onDragStart={() => setDraggingItemId(item.id)}
                          onDragEnd={() => setDraggingItemId(null)}
                        />
                      ))}
                    </div>
                  )}
                </div>
                <section className="panel room-sticky">
                  <RoomCanvas
                    organizers={state.organizers}
                    zones={state.roomZones}
                    items={state.items}
                    suggestions={state.suggestions}
                    draggingItemId={draggingItemId}
                    expandedId={expandedBin}
                    onExpand={setExpandedBin}
                    onMoveBin={(id, x, y) => persist(moveOrganizerOnCanvas(state, id, x, y))}
                    onResizeBin={(id, width, height) => persist(resizeOrganizerOnCanvas(state, id, width, height))}
                    onRenameZone={(id, name) => persist(updateRoomZone(state, id, { name }))}
                    onDropItem={(itemId, organizerId, compartmentId) => {
                      persist(assignItemByDrop(state, itemId, organizerId, compartmentId))
                      setDraggingItemId(null)
                    }}
                  />
                </section>
              </div>

              {state.tasks.some((task) => task.status === 'pending') && (
                <button className="btn primary big" onClick={() => setStep('putaway')}>
                  Next: Put Away
                </button>
              )}
            </>
          )}

          {step === 'scan' && (
            <ScanRoom
              state={state}
              onChange={persist}
              onStatus={setStatus}
              onOpenSettings={() => setStep('settings')}
              onCamera={() => setCameraFor('room')}
              expandedBin={expandedBin}
              setExpandedBin={setExpandedBin}
              draggingItemId={draggingItemId}
              setDraggingItemId={setDraggingItemId}
              onScanPhoto={async (photoPath) => {
                persist(await ingestRoomScan(state, photoPath, setStatus))
              }}
            />
          )}

          {step === 'putaway' && (
            <PutAway
              state={state}
              current={current}
              filter={filter}
              setFilter={setFilter}
              pileFilter={pileFilter}
              setPileFilter={setPileFilter}
              progress={progress}
              onChange={persist}
            />
          )}

          {step === 'find' && <FindAnything query={query} setQuery={setQuery} hits={hits} />}
          {step === 'settings' && <SettingsPanel state={state} dataPath={dataPath} onChange={persist} onStatus={setStatus} />}
        </main>
      </div>

      <datalist id="zones">
        {DEFAULT_ZONES.map((zone) => (
          <option key={zone} value={zone} />
        ))}
      </datalist>

      {cameraFor && (
        <WebcamCapture
          onClose={() => setCameraFor(null)}
          onCapture={async (bytes) => {
            const photoPath = await api.importPhotoBytes(bytes, '.jpg')
            if (cameraFor === 'bin') addBinPhotos([photoPath])
            else if (cameraFor === 'room') persist(await ingestRoomScan(state, photoPath, setStatus))
            else await addItemPhotos([photoPath])
            setCameraFor(null)
          }}
        />
      )}
    </div>
  )
}

function NavButton({ n, label, active, onClick }: { n: string; label: string; active: boolean; onClick: () => void }) {
  return (
    <button className={active ? 'active' : ''} onClick={onClick}>
      <span className="step-index">{n}</span>
      {label}
    </button>
  )
}

function titleFor(step: WorkflowStep): string {
  if (step === 'map') return 'Map Storage'
  if (step === 'upload') return 'Upload Items'
  if (step === 'scan') return 'Scan Room'
  if (step === 'putaway') return 'Put Away'
  if (step === 'find') return 'Find Anything'
  return 'Settings'
}

function subtitleFor(step: WorkflowStep): string {
  if (step === 'map') return 'Photograph or add every bin, then arrange them on the room canvas.'
  if (step === 'upload') return 'Identify items, then drag each card onto the recommended bin or drawer.'
  if (step === 'scan') return 'Photograph the room, review spotted items, and send each one to a real bin and drawer.'
  if (step === 'putaway') return 'One clear step at a time: grab the item and put it in the highlighted drawer.'
  if (step === 'find') return 'Search for an item and see its photo, bin, and exact drawer.'
  return 'Theme, backups, and optional vision providers stay on this computer.'
}

function Photo({ path, tall }: { path: string | null; tall?: boolean }) {
  const url = api.photoUrl(path)
  if (!url) return <div className={`photo-fallback ${tall ? 'tall' : ''}`}>No photo yet</div>
  return <img className={`photo ${tall ? 'tall' : ''}`} src={url} alt="" />
}

function BinPhoto({ organizer, highlightId }: { organizer: Organizer; highlightId?: string | null }) {
  const rows = organizer.gridRows
  const cols = organizer.gridCols
  return (
    <div className="photo-wrap">
      <Photo path={organizer.photoPath} tall />
      {rows && cols ? (
        <div
          className="grid-overlay"
          style={{ gridTemplateRows: `repeat(${rows}, 1fr)`, gridTemplateColumns: `repeat(${cols}, 1fr)` }}
        >
          {organizer.compartments.map((compartment) => (
            <div key={compartment.id} className={`grid-cell ${compartment.id === highlightId ? 'highlight' : ''}`}>
              {compartment.number}
            </div>
          ))}
        </div>
      ) : null}
    </div>
  )
}

function BinCard({
  organizer,
  state,
  onChange,
  onStatus
}: {
  organizer: Organizer
  state: AppState
  onChange: (state: AppState) => void
  onStatus: (message: string) => void
}) {
  const setCount = (count: number) =>
    onChange(setOrganizerDrawers(state, organizer.id, count, organizer.gridRows, organizer.gridCols))

  return (
    <article className="panel bin-card">
      <BinPhoto organizer={organizer} />
      <div className="fields">
        <label>
          Name
          <input value={organizer.name} onChange={(event) => onChange(updateOrganizer(state, organizer.id, { name: event.target.value }))} />
        </label>
        <label>
          Zone
          <input value={organizer.zone} onChange={(event) => onChange(updateOrganizer(state, organizer.id, { zone: event.target.value }))} />
        </label>
      </div>
      <div className="row">
        <strong>Drawer count</strong>
        <div className="stepper">
          <button className="btn" onClick={() => setCount(Math.max(1, organizer.drawerCount - 1))}>
            −
          </button>
          <span>{organizer.drawerCount}</span>
          <button className="btn" onClick={() => setCount(organizer.drawerCount + 1)}>
            +
          </button>
        </div>
        {visionReady(state.settings) && organizer.photoPath && (
          <button
            className="btn"
            onClick={async () => {
              try {
                const analysis = await api.analyzeDrawers(visionConfigFromSettings(state.settings), organizer.photoPath!)
                onChange(setOrganizerDrawers(state, organizer.id, analysis.drawerCount, analysis.rows, analysis.cols))
                onStatus(analysis.notes || `Counted ${analysis.drawerCount} drawers.`)
              } catch (error) {
                onStatus(error instanceof Error ? error.message : 'Could not count drawers from the photo.')
              }
            }}
          >
            Count drawers from photo
          </button>
        )}
      </div>
      <div className="fields">
        <label>
          Rows
          <input
            type="number"
            min={0}
            value={organizer.gridRows ?? ''}
            onChange={(event) =>
              onChange(
                setOrganizerDrawers(
                  state,
                  organizer.id,
                  organizer.drawerCount,
                  event.target.value ? Number(event.target.value) : null,
                  organizer.gridCols
                )
              )
            }
          />
        </label>
        <label>
          Columns
          <input
            type="number"
            min={0}
            value={organizer.gridCols ?? ''}
            onChange={(event) =>
              onChange(
                setOrganizerDrawers(
                  state,
                  organizer.id,
                  organizer.drawerCount,
                  organizer.gridRows,
                  event.target.value ? Number(event.target.value) : null
                )
              )
            }
          />
        </label>
      </div>
      <div className="drawer-list">
        {organizer.compartments.map((compartment) => (
          <div className="drawer-row" key={compartment.id}>
            <span>Drawer {compartment.number}</span>
            <input
              placeholder="Optional label"
              value={compartment.label}
              onChange={(event) => onChange(patchDrawer(state, organizer.id, compartment.id, { label: event.target.value }))}
            />
            <select
              value={compartment.size}
              onChange={(event) =>
                onChange(patchDrawer(state, organizer.id, compartment.id, { size: event.target.value as typeof compartment.size }))
              }
            >
              {DRAWER_SIZES.map((size) => (
                <option key={size.value} value={size.value}>
                  {size.label}
                </option>
              ))}
            </select>
          </div>
        ))}
      </div>
      <button className="btn danger" onClick={() => onChange(deleteOrganizer(state, organizer.id))}>
        Delete bin
      </button>
    </article>
  )
}

function ItemCard({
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
  const [overrideOrg, setOverrideOrg] = useState(feedback.suggestion?.organizerId ?? '')
  const selectedOrg = state.organizers.find((entry) => entry.id === overrideOrg)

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
      <Photo path={item.photoPath} />
      <label>
        Name
        <input value={item.name} onChange={(event) => onChange(updateItem(state, item.id, { name: event.target.value }))} />
      </label>
      {item.identification && <p className="muted">{item.identification}</p>}
      {item.seenInRoom && <p className="muted">Seen: {item.seenInRoom}</p>}
      <div className="fields">
        <label>
          Category
          <select value={item.category} onChange={(event) => onChange(updateItem(state, item.id, { category: event.target.value }))}>
            {[...CATEGORIES.map((category) => category.name), 'Uncategorized'].map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        </label>
        <label>
          How often
          <select
            value={item.usage}
            onChange={(event) => onChange(updateItem(state, item.id, { usage: event.target.value as Item['usage'] }))}
          >
            {USAGE_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="suggestion">
        <strong>{feedback.headline}</strong>
        <p className="muted">{formatPlacementSentence(feedback)}</p>
        <button className="btn good" onClick={() => onChange(acceptSuggestion(state, item.id))} disabled={!feedback.suggestion}>
          Accept Recommendation
        </button>
      </div>
      <div className="fields">
        <label>
          Change bin
          <select value={overrideOrg} onChange={(event) => setOverrideOrg(event.target.value)}>
            <option value="">Choose bin</option>
            {state.organizers.map((organizer) => (
              <option key={organizer.id} value={organizer.id}>
                {organizer.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Change drawer
          <select id={`drawer-${item.id}`} defaultValue={feedback.suggestion?.compartmentId ?? ''} disabled={!selectedOrg}>
            <option value="">Any / first match</option>
            {selectedOrg?.compartments.map((compartment) => (
              <option key={compartment.id} value={compartment.id}>
                {drawerDisplayName(compartment)}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="row">
        <button
          className="btn"
          disabled={!overrideOrg}
          onClick={() => {
            const select = document.getElementById(`drawer-${item.id}`) as HTMLSelectElement | null
            onChange(overridePlacement(state, item.id, overrideOrg, select?.value || selectedOrg?.compartments[0]?.id || null))
          }}
        >
          Change Bin/Drawer
        </button>
        <button className="btn danger" onClick={() => onChange(deleteItem(state, item.id))}>
          Remove
        </button>
      </div>
    </article>
  )
}

function PutAway({
  state,
  current,
  filter,
  setFilter,
  pileFilter,
  setPileFilter,
  progress,
  onChange
}: {
  state: AppState
  current: ReturnType<typeof pendingTasks>[number] | null
  filter: TaskFilter
  setFilter: (filter: TaskFilter) => void
  pileFilter: string
  setPileFilter: (value: string) => void
  progress: { done: number; remaining: number; total: number }
  onChange: (state: AppState) => void
}) {
  const item = current ? state.items.find((entry) => entry.id === current.itemId) : null
  const organizer = current ? state.organizers.find((entry) => entry.id === current.destOrganizerId) : null
  const drawer = organizer?.compartments.find((entry) => entry.id === current?.destCompartmentId)
  const [changeOrg, setChangeOrg] = useState(current?.destOrganizerId ?? '')
  const [changeDrawer, setChangeDrawer] = useState(current?.destCompartmentId ?? '')
  const selected = state.organizers.find((entry) => entry.id === changeOrg)

  useEffect(() => {
    setChangeOrg(current?.destOrganizerId ?? '')
    setChangeDrawer(current?.destCompartmentId ?? '')
  }, [current?.id, current?.destOrganizerId, current?.destCompartmentId])

  return (
    <>
      <section className="panel">
        <div className="progress">
          <span style={{ width: `${progress.total ? (progress.done / progress.total) * 100 : 0}%` }} />
        </div>
        <p className="muted">
          {progress.remaining} remaining · {progress.done} put away
        </p>
        <div className="row">
          {(
            [
              ['all', 'All'],
              ['quick-wins', 'Quick wins'],
              ['cords-wire', 'Cords & wire management'],
              ['test-bench', 'Test Bench first']
            ] as [TaskFilter, string][]
          ).map(([value, label]) => (
            <button key={value} className={`chip ${filter === value ? 'active' : ''}`} onClick={() => setFilter(value)}>
              {label}
            </button>
          ))}
          <select
            value={pileFilter}
            onChange={(event) => {
              setPileFilter(event.target.value)
              setFilter('pile')
            }}
          >
            <option value="">By pile</option>
            {state.piles.map((pile) => (
              <option key={pile.id} value={pile.id}>
                {pile.name}
              </option>
            ))}
          </select>
        </div>
      </section>

      {!current || !item || !organizer ? (
        <section className="panel empty">
          <h3>Nothing waiting to put away</h3>
          <p>Accept a recommendation or drag an item onto a bin, then come back here.</p>
        </section>
      ) : (
        <section className="panel">
          <p className="task-copy">{describeTask(current, state.items, state.organizers, state.piles)}</p>
          <div className="task-stage">
            <div>
              <h3>Item</h3>
              <Photo path={item.photoPath} tall />
              <p>{item.name}</p>
              {item.seenInRoom ? <p className="muted">Seen in room: {item.seenInRoom}</p> : null}
            </div>
            <div>
              <h3>
                Destination · {organizer.name}
                {drawer ? ` · ${drawerDisplayName(drawer)}` : ''}
              </h3>
              <BinPhoto organizer={organizer} highlightId={drawer?.id} />
            </div>
          </div>
          <div className="row" style={{ marginTop: 16 }}>
            <button className="btn good big" onClick={() => onChange(completeOrganizeTask(state, current.id))}>
              Done
            </button>
            <button className="btn big" onClick={() => onChange(skipOrganizeTask(state, current.id))}>
              Skip
            </button>
          </div>
          <div className="fields" style={{ marginTop: 16 }}>
            <label>
              Change bin
              <select value={changeOrg} onChange={(event) => setChangeOrg(event.target.value)}>
                {state.organizers.map((entry) => (
                  <option key={entry.id} value={entry.id}>
                    {entry.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Change drawer
              <select value={changeDrawer} onChange={(event) => setChangeDrawer(event.target.value)}>
                {selected?.compartments.map((compartment) => (
                  <option key={compartment.id} value={compartment.id}>
                    {drawerDisplayName(compartment)}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <button className="btn" onClick={() => onChange(changeOrganizeDestination(state, current.id, changeOrg, changeDrawer || null))}>
            Change Destination
          </button>
        </section>
      )}
    </>
  )
}

function FindAnything({
  query,
  setQuery,
  hits
}: {
  query: string
  setQuery: (value: string) => void
  hits: ReturnType<typeof searchAll>
}) {
  return (
    <section className="panel">
      <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Where did I put SATA cables?" />
      {query && hits.length === 0 && <p className="muted">No matches yet.</p>}
      <div className="grid" style={{ marginTop: 14 }}>
        {hits.map((hit) => (
          <article className="suggestion search-hit" key={`${hit.kind}-${hit.id}`}>
            <Photo path={hit.itemPhotoPath} />
            <Photo path={hit.binPhotoPath} />
            <div>
              <strong>{hit.title}</strong>
              <p className="muted">{hit.subtitle}</p>
              {hit.drawerNumber ? <p>Drawer {hit.drawerNumber}</p> : null}
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}

function SettingsPanel({
  state,
  dataPath,
  onChange,
  onStatus
}: {
  state: AppState
  dataPath: string
  onChange: (state: AppState) => void
  onStatus: (message: string) => void
}) {
  const configured = isVisionConfigured(visionConfigFromSettings(state.settings))
  return (
    <section className="panel">
      <p className="muted">Data folder: {dataPath}</p>
      <div className="row">
        <button className="btn" onClick={() => api.openDataFolder()}>
          Open data folder
        </button>
        <button
          className="btn"
          onClick={async () => {
            const ok = await api.exportBackup()
            onStatus(ok ? 'Backup exported.' : 'Export cancelled.')
          }}
        >
          Export JSON backup
        </button>
        <button
          className="btn"
          onClick={async () => {
            const imported = await api.importBackup()
            if (imported) onChange(imported)
          }}
        >
          Import JSON backup
        </button>
      </div>
      <h3>Vision providers</h3>
      <p className="muted">
        Optional. Keys and local endpoints are saved only in this app’s config. The offline Quick-Pick path always works.
        {configured ? ' A provider is ready.' : ' No provider is configured yet.'}
      </p>
      <div className="fields">
        <label>
          Provider
          <select
            value={state.settings.aiProvider}
            onChange={(event) => {
              const provider = event.target.value as AppState['settings']['aiProvider']
              const knownDefaults = ['', 'http://localhost:11434', 'https://api.x.ai/v1', 'https://api.openai.com/v1']
              const nextDefault =
                provider === 'ollama'
                  ? 'http://localhost:11434'
                  : provider === 'xai'
                    ? 'https://api.x.ai/v1'
                    : provider === 'openai'
                      ? 'https://api.openai.com/v1'
                      : state.settings.aiBaseUrl
              onChange(
                updateSettings(state, {
                  aiProvider: provider,
                  aiBaseUrl: knownDefaults.includes(state.settings.aiBaseUrl) ? nextDefault : state.settings.aiBaseUrl
                })
              )
            }}
          >
            <option value="none">None — offline only</option>
            <option value="xai">xAI / Grok Vision</option>
            <option value="openai">OpenAI Vision</option>
            <option value="ollama">Local Ollama Vision</option>
          </select>
        </label>
        <label>
          Model
          <input
            value={state.settings.aiModel}
            placeholder={state.settings.aiProvider === 'ollama' ? 'llama3.2-vision or llava' : 'Leave blank for default'}
            onChange={(event) => onChange(updateSettings(state, { aiModel: event.target.value }))}
          />
        </label>
        <label>
          Base URL
          <input
            value={state.settings.aiBaseUrl}
            onChange={(event) => onChange(updateSettings(state, { aiBaseUrl: event.target.value }))}
          />
        </label>
        <label>
          API key
          <input
            type="password"
            value={state.settings.aiApiKey}
            onChange={(event) => onChange(updateSettings(state, { aiApiKey: event.target.value }))}
            placeholder={state.settings.aiProvider === 'ollama' ? 'Not required for local Ollama' : 'Optional until you enable cloud vision'}
          />
        </label>
      </div>
    </section>
  )
}
