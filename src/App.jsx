// src/App.jsx
import { useState, useCallback, useRef, useEffect } from 'react'
import UploadZone from './components/UploadZone.jsx'
import ResizeSettings from './components/ResizeSettings.jsx'
import NamingFormat from './components/NamingFormat.jsx'
import FileList from './components/FileList.jsx'
import ProgressPanel from './components/ProgressPanel.jsx'
import PreviewGrid from './components/PreviewGrid.jsx'
import { validateFiles, formatBytes } from './lib/validate.js'
import { extractImagesFromZip, buildZip, triggerDownload } from './lib/zipUtils.js'
import { useWorkerPool } from './hooks/useWorkerPool.js'
import styles from './App.module.css'

const DEFAULT_SETTINGS = {
  mode: 'size',
  outputFormat: 'KEEP',
  keepAspect: true,
  // size mode
  targetSize: 200,
  sizeUnit: 'KB',
  preferFormat: 'JPEG',
  // resolution mode
  resMode: 'Pixels',
  widthVal: 1920,
  heightVal: 1080,
  dpi: 300,
}

const PREVIEW_MAX = 4

export default function App() {
  // Loaded image entries: { name, arrayBuffer }
  const [images, setImages] = useState([])
  const [fileErrors, setFileErrors] = useState([])
  const [settings, setSettings] = useState(DEFAULT_SETTINGS)
  const [namingPrefix, setNamingPrefix] = useState('')
  const [downloadName, setDownloadName] = useState('resized-images')
  const [running, setRunning] = useState(false)
  const [status, setStatus] = useState({ stage: 'idle', current: 0, total: 0, errors: [], savedBytes: 0, outputCount: 0 })
  const [previews, setPreviews] = useState([])
  const [downloadReady, setDownloadReady] = useState(null) // { bytes, name }

  const { initPool, terminatePool, dispatch } = useWorkerPool()
  const abortRef = useRef(false)

  useEffect(() => {
    initPool()
    return () => terminatePool()
  }, [])

  // ── Load images from File objects ─────────────────────────────────────────
  const loadFiles = useCallback(async (files) => {
    const { valid, errors } = validateFiles(files)
    const entries = []
    for (const { file, name } of valid) {
      const ab = await file.arrayBuffer()
      entries.push({ name, arrayBuffer: ab })
    }
    setImages(prev => [...prev, ...entries])
    setFileErrors(prev => [...prev, ...errors])
    setDownloadReady(null)
    setPreviews([])
  }, [])

  // ── Load images from ZIP ──────────────────────────────────────────────────
  const loadZip = useCallback(async (zipFile) => {
    setStatus({ stage: 'extracting', current: 0, total: 0, errors: [], savedBytes: 0, outputCount: 0 })
    try {
      const entries = await extractImagesFromZip(zipFile, ({ done, total }) => {
        setStatus(s => ({ ...s, current: done, total }))
      })
      // validate names
      const fakeFiles = entries.map(e => ({ name: e.name, size: e.arrayBuffer.byteLength }))
      const { valid, errors } = validateFiles(fakeFiles)
      const validNames = new Set(valid.map(v => v.name))
      const validEntries = entries.filter(e => validNames.has(e.name))
      setImages(prev => [...prev, ...validEntries])
      setFileErrors(prev => [...prev, ...errors])
      setStatus({ stage: 'idle', current: 0, total: 0, errors: [], savedBytes: 0, outputCount: 0 })
    } catch (err) {
      setStatus({ stage: 'error', current: 0, total: 0, errors: [`ZIP read failed: ${err.message}`], savedBytes: 0, outputCount: 0 })
    }
    setDownloadReady(null)
    setPreviews([])
  }, [])

  const clearAll = useCallback(() => {
    setImages([])
    setFileErrors([])
    setStatus({ stage: 'idle', current: 0, total: 0, errors: [], savedBytes: 0, outputCount: 0 })
    setPreviews([])
    setDownloadReady(null)
  }, [])

  // ── Main conversion ───────────────────────────────────────────────────────
  const startConversion = useCallback(async () => {
    if (images.length === 0 || running) return
    abortRef.current = false
    setRunning(true)
    setPreviews([])
    setDownloadReady(null)

    const total = images.length
    const errors = []
    const outputFiles = [] // { name, buffer: Uint8Array }
    const previewData = [] // up to PREVIEW_MAX
    let current = 0
    let savedBytes = 0

    setStatus({ stage: 'processing', current: 0, total, errors: [], savedBytes: 0, outputCount: 0 })

    // Build settings payload (no ArrayBuffers)
    const targetBytes = settings.sizeUnit === 'KB'
      ? settings.targetSize * 1024
      : settings.targetSize * 1024 * 1024

    // Dispatch all images concurrently through worker pool
    const tasks = images.map((img, idx) => ({
      id: idx,
      arrayBuffer: img.arrayBuffer.slice(0), // clone so we can transfer
      fileName: img.name,
      settings: {
        mode: settings.mode,
        outputFormat: settings.outputFormat,
        keepAspect: settings.keepAspect,
        targetBytes,
        preferFormat: settings.preferFormat,
        resMode: settings.resMode,
        widthVal: settings.widthVal,
        heightVal: settings.heightVal,
        dpi: settings.dpi,
        namingPrefix: namingPrefix.trim(),
        seqIndex: idx,
      },
    }))

    const promises = tasks.map(task =>
      dispatch(task)
        .then(result => ({ idx: task.id, result, origSize: task.arrayBuffer?.byteLength ?? images[task.id].arrayBuffer.byteLength }))
        .catch(err => ({ idx: task.id, error: err.message }))
    )

    // As each settles, update UI
    let done = 0
    for (const p of promises) {
      const res = await p
      done++

      if (res.error) {
        errors.push(`"${images[res.idx].name}": ${res.error}`)
      } else {
        const { result } = res
        const origSize = images[res.idx].arrayBuffer.byteLength
        savedBytes += (origSize - result.outSize)
        outputFiles.push({ name: result.outFileName, buffer: new Uint8Array(result.outBuffer) })

        // Collect preview
        if (previewData.length < PREVIEW_MAX) {
          const origBlob = new Blob([images[res.idx].arrayBuffer])
          const outBlob = new Blob([result.outBuffer])
          previewData.push({
            origUrl: URL.createObjectURL(origBlob),
            origSize,
            outUrl: URL.createObjectURL(outBlob),
            outSize: result.outSize,
            outName: result.outFileName,
          })
          setPreviews([...previewData])
        }
      }

      setStatus({ stage: 'processing', current: done, total, errors: [...errors], savedBytes, outputCount: outputFiles.length })
    }

    // Build ZIP
    setStatus(s => ({ ...s, stage: 'zipping' }))
    const zipBytes = buildZip(outputFiles)

    setStatus({
      stage: 'done',
      current: total,
      total,
      errors,
      savedBytes,
      outputCount: outputFiles.length,
    })

    const safeDlName = (downloadName.trim() || 'resized-images').replace(/[/\\?%*:|"<>]/g, '-')
    setDownloadReady({ bytes: zipBytes, name: `${safeDlName}.zip` })
    setRunning(false)
  }, [images, running, settings, namingPrefix, downloadName, dispatch])

  const doDownload = useCallback(() => {
    if (downloadReady) triggerDownload(downloadReady.bytes, downloadReady.name)
  }, [downloadReady])

  const startNew = useCallback(() => {
    clearAll()
    setStatus({ stage: 'idle', current: 0, total: 0, errors: [], savedBytes: 0, outputCount: 0 })
  }, [clearAll])

  const isIdle = status.stage === 'idle'
  const isDone = status.stage === 'done'

  return (
    <div className={styles.layout}>
      {/* Header */}
      <header className={styles.header}>
        <div className={styles.logo}>
            <img
                src="/Snapicon.png"
                alt="SnapScale"
                className={styles.logoImg}
            />
            <span className={styles.logoText}>Znap<strong> Scale</strong></span>
        </div>
        <p className={styles.tagline}>Resize · Compress · Optimize</p>
      </header>

      <main className={styles.main}>
        {/* Left column */}
        <div className={styles.col}>
          <section className={styles.card}>
            <h2 className={styles.sectionTitle}>Upload</h2>
            <UploadZone onFiles={loadFiles} onZip={loadZip} disabled={running} />
            <FileList
              files={images}
              errors={fileErrors}
              onClear={clearAll}
            />
          </section>

          <section className={styles.card}>
            <h2 className={styles.sectionTitle}>Naming</h2>
            <NamingFormat
              value={namingPrefix}
              onChange={setNamingPrefix}
              sampleOrigName={images[0]?.name}
              disabled={running}
            />
            <div style={{ marginTop: 14 }}>
              <label>Download filename</label>
              <div style={{ display: 'flex', alignItems: 'center', gap: 0 }}>
                <input
                  type="text"
                  value={downloadName}
                  onChange={e => setDownloadName(e.target.value)}
                  disabled={running}
                  style={{ borderRadius: 'var(--radius-sm) 0 0 var(--radius-sm)', borderRight: 'none' }}
                />
                <span style={{
                  background: 'var(--surface2)',
                  border: '1px solid var(--border)',
                  borderLeft: 'none',
                  borderRadius: '0 var(--radius-sm) var(--radius-sm) 0',
                  padding: '8px 12px',
                  fontSize: 13,
                  color: 'var(--text-dim)',
                  fontFamily: 'var(--mono)',
                  whiteSpace: 'nowrap',
                }}>.zip</span>
              </div>
            </div>
          </section>
        </div>

        {/* Right column */}
        <div className={styles.col}>
          <section className={styles.card}>
            <h2 className={styles.sectionTitle}>Resize Settings</h2>
            <ResizeSettings settings={settings} onChange={setSettings} disabled={running} />
          </section>

          <section className={styles.card}>
            <ProgressPanel status={status} />

            <div className={styles.actionRow}>
              {!isDone ? (
                <button
                  className={styles.convertBtn}
                  onClick={startConversion}
                  disabled={running || images.length === 0}
                >
                  {running
                    ? `Converting… (${status.current}/${status.total})`
                    : `Convert ${images.length > 0 ? images.length + ' image' + (images.length > 1 ? 's' : '') : ''}`}
                </button>
              ) : (
                <div className={styles.doneRow}>
                  <button className={styles.downloadBtn} onClick={doDownload}>
                    ↓ Download {downloadReady?.name}
                  </button>
                  <button className={styles.newBtn} onClick={startNew}>
                    Start New
                  </button>
                </div>
              )}
            </div>

            <PreviewGrid previews={previews} />
          </section>
        </div>
      </main>

      <footer className={styles.footer}>
        Created by Dharnu
      </footer>
    </div>
  )
}