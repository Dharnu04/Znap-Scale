// src/components/FileList.jsx
import styles from './FileList.module.css'
import { formatBytes } from '../lib/validate.js'

export default function FileList({ files, errors, onClear }) {
  if (files.length === 0 && errors.length === 0) return null

  return (
    <div className={styles.wrap}>
      <div className={styles.header}>
        <div className={styles.counts}>
          <span className={styles.countBig}>{files.length}</span>
          <span className={styles.countLabel}>image{files.length !== 1 ? 's' : ''} ready</span>
        </div>
        <button className={styles.clearBtn} onClick={onClear}>Clear all</button>
      </div>

      {errors.length > 0 && (
        <div className={styles.errBox}>
          <strong>{errors.length} file(s) skipped:</strong>
          <ul>{errors.map((e, i) => <li key={i}>{e}</li>)}</ul>
        </div>
      )}

      <div className={styles.list}>
        {files.slice(0, 12).map((f, i) => (
          <div key={i} className={styles.row}>
            <span className={styles.fname}>{f.name}</span>
            <span className={styles.fsize}>{formatBytes(f.arrayBuffer?.byteLength ?? f.file?.size ?? 0)}</span>
          </div>
        ))}
        {files.length > 12 && (
          <div className={styles.more}>+ {files.length - 12} more files</div>
        )}
      </div>
    </div>
  )
}