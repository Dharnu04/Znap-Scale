// src/components/PreviewGrid.jsx
import { useEffect, useState } from 'react'
import styles from './PreviewGrid.module.css'
import { formatBytes } from '../lib/validate.js'

export default function PreviewGrid({ previews }) {
  // previews: Array<{ origUrl, origSize, outUrl, outSize, outName }>
  if (!previews || previews.length === 0) return null

  return (
    <div className={styles.wrap}>
      <h3 className={styles.title}>Preview <span className={styles.badge}>first {previews.length}</span></h3>
      <div className={styles.grid}>
        {previews.map((p, i) => (
          <PreviewCard key={i} {...p} />
        ))}
      </div>
    </div>
  )
}

function PreviewCard({ origUrl, origSize, outUrl, outSize, outName }) {
  const [side, setSide] = useState('out')
  const saved = origSize - outSize
  const savedPct = origSize > 0 ? Math.round((saved / origSize) * 100) : 0

  return (
    <div className={styles.card}>
      <div className={styles.imgWrap}>
        <img
          src={side === 'out' ? outUrl : origUrl}
          alt={outName}
          className={styles.img}
        />
        <div className={styles.toggleRow}>
          <button
            className={`${styles.toggle} ${side === 'out' ? styles.toggleActive : ''}`}
            onClick={() => setSide('out')}
          >After</button>
          <button
            className={`${styles.toggle} ${side === 'orig' ? styles.toggleActive : ''}`}
            onClick={() => setSide('orig')}
          >Before</button>
        </div>
      </div>
      <div className={styles.meta}>
        <span className={styles.name} title={outName}>{outName}</span>
        <div className={styles.sizes}>
          <span className={styles.origSize}>{formatBytes(origSize)}</span>
          <span className={styles.arrow}>→</span>
          <span className={styles.outSize}>{formatBytes(outSize)}</span>
          {saved > 0 && <span className={styles.saved}>-{savedPct}%</span>}
          {saved < 0 && <span className={styles.bigger}>+{Math.abs(savedPct)}%</span>}
        </div>
      </div>
    </div>
  )
}