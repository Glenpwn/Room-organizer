import { useState } from 'react'
import { getApi, importDroppedFiles } from './api'

interface Props {
  label: string
  hint: string
  multiple?: boolean
  onPhotos: (photoPaths: string[]) => void
  onCamera: () => void
}

export default function PhotoDrop({ label, hint, multiple = false, onPhotos, onCamera }: Props) {
  const [active, setActive] = useState(false)

  const handleFiles = async (files: File[]) => {
    const paths = await importDroppedFiles(files)
    if (paths.length) onPhotos(paths)
  }

  return (
    <div
      className={`dropzone ${active ? 'active' : ''}`}
      onDragOver={(event) => {
        event.preventDefault()
        setActive(true)
      }}
      onDragLeave={() => setActive(false)}
      onDrop={async (event) => {
        event.preventDefault()
        setActive(false)
        await handleFiles(Array.from(event.dataTransfer.files))
      }}
    >
      <strong>{label}</strong>
      <p className="muted">{hint}</p>
      <div className="row">
        <button
          className="btn primary"
          onClick={async () => {
            const api = getApi()
            if (multiple) {
              const paths = await api.pickPhotos()
              if (paths.length) onPhotos(paths)
            } else {
              const path = await api.pickPhoto()
              if (path) onPhotos([path])
            }
          }}
        >
          Choose photo{multiple ? 's' : ''}
        </button>
        <button className="btn" onClick={onCamera}>
          Use camera
        </button>
      </div>
    </div>
  )
}
