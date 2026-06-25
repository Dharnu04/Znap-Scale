// src/components/NamingFormat.jsx
import { useState } from 'react'
import styles from './NamingFormat.module.css'

export default function NamingFormat({ value, onChange, sampleOrigName, disabled }) {
  // value: '' means use original filename
  const seqExample = '01'
  const preview = value
    ? `${value}-${seqExample}.jpg`
    : `${(sampleOrigName || 'photo').replace(/\.[^.]+$/, '')}-${seqExample}.jpg`

  return (
    <div className={styles.wrap}>
      <div className={styles.header}>
        <div>
          <label style={{ marginBottom: 4 }}>Output Filename Format</label>
          <p className={styles.desc}>Leave blank to use each image's original name</p>
        </div>
        {value && (
          <button className={styles.clearBtn} onClick={() => onChange('')} disabled={disabled}>
            Use original names
          </button>
        )}
      </div>

      <div className={styles.inputRow}>
        <input
          type="text"
          placeholder="e.g.  product-batch  or  client-photos"
          value={value}
          onChange={e => onChange(e.target.value.replace(/[/\\?%*:|"<>]/g, ''))}
          disabled={disabled}
          maxLength={80}
        />
        <span className={styles.suffix}>-SS.ext</span>
      </div>

      <div className={styles.preview}>
        <span className={styles.previewLabel}>Preview</span>
        <code className={styles.previewName}>{preview}</code>
        {!value && <span className={styles.previewNote}>, photo2-02.jpg, …</span>}
        {value && <span className={styles.previewNote}>, {value}-02.jpg, {value}-03.jpg, …</span>}
      </div>
    </div>
  )
}