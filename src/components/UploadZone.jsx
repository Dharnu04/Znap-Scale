// src/components/UploadZone.jsx
import { useRef, useState } from 'react'
import styles from './UploadZone.module.css'

export default function UploadZone({ onFiles, onZip, disabled }) {
  const [drag, setDrag] = useState(false)
  const fileRef = useRef()
  const zipRef = useRef()

  function handleDrop(e) {
    e.preventDefault()
    setDrag(false)
    if (disabled) return
    const dt = e.dataTransfer
    const files = [...dt.files]
    const zips = files.filter(f => f.name.endsWith('.zip'))
    const imgs = files.filter(f => !f.name.endsWith('.zip'))
    if (zips.length) onZip(zips[0])
    if (imgs.length) onFiles(imgs)
  }

  return (
    <div className={styles.zone}>
      <div
        className={`${styles.drop} ${drag ? styles.dragOver : ''} ${disabled ? styles.disabled : ''}`}
        onDragOver={e => { e.preventDefault(); setDrag(true) }}
        onDragLeave={() => setDrag(false)}
        onDrop={handleDrop}
      >
        <div className={styles.icon}>
          <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
            <polyline points="17 8 12 3 7 8"/>
            <line x1="12" y1="3" x2="12" y2="15"/>
          </svg>
        </div>
        <p className={styles.headline}>Drop images or a ZIP here</p>
        <p className={styles.sub}>PNG · JPEG · WebP · BMP &nbsp;|&nbsp; Up to 500 files &nbsp;|&nbsp; 500 MB ZIP max</p>
        <div className={styles.btnRow}>
          <button className={styles.pickBtn} onClick={() => fileRef.current.click()} disabled={disabled}>
            Choose Images
          </button>
          <button className={styles.pickBtn} onClick={() => zipRef.current.click()} disabled={disabled}>
            Choose ZIP
          </button>
        </div>
        <input
          ref={fileRef} type="file" hidden multiple
          accept=".png,.jpg,.jpeg,.webp,.bmp"
          onChange={e => { onFiles([...e.target.files]); e.target.value = '' }}
        />
        <input
          ref={zipRef} type="file" hidden
          accept=".zip"
          onChange={e => { if (e.target.files[0]) onZip(e.target.files[0]); e.target.value = '' }}
        />
      </div>
    </div>
  )
}