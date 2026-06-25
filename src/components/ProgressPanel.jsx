// src/components/ProgressPanel.jsx
import styles from './ProgressPanel.module.css'
import { formatBytes } from '../lib/validate.js'

const STAGE_LABELS = {
  idle: '',
  extracting: 'Extracting ZIP',
  reading: 'Reading images',
  processing: 'Resizing & compressing',
  zipping: 'Building ZIP',
  done: 'Complete',
  error: 'Error',
}

export default function ProgressPanel({ status }) {
  const { stage, current, total, errors, savedBytes, outputCount } = status
  if (stage === 'idle') return null

  const pct = total > 0 ? Math.round((current / total) * 100) : 0
  const stageLabel = STAGE_LABELS[stage] ?? stage

  return (
    <div className={styles.panel}>
      <div className={styles.stageRow}>
        <span className={`${styles.dot} ${stage === 'done' ? styles.dotDone : stage === 'error' ? styles.dotError : styles.dotActive}`} />
        <span className={styles.stageLabel}>{stageLabel}</span>
        {total > 0 && stage !== 'done' && (
          <span className={styles.count}>{current} / {total}</span>
        )}
      </div>

      {stage !== 'done' && stage !== 'error' && (
        <div className={styles.barWrap}>
          <div className={styles.bar} style={{ width: `${pct}%` }} />
        </div>
      )}

      {stage === 'done' && (
        <div className={styles.summary}>
          <div className={styles.stat}>
            <span className={styles.statVal}>{outputCount}</span>
            <span className={styles.statKey}>files converted</span>
          </div>
          {savedBytes > 0 && (
            <div className={styles.stat}>
              <span className={styles.statVal} style={{ color: 'var(--success)' }}>
                -{formatBytes(savedBytes)}
              </span>
              <span className={styles.statKey}>total saved</span>
            </div>
          )}
          {errors.length > 0 && (
            <div className={styles.stat}>
              <span className={styles.statVal} style={{ color: 'var(--error)' }}>{errors.length}</span>
              <span className={styles.statKey}>skipped</span>
            </div>
          )}
        </div>
      )}

      {errors.length > 0 && (
        <details className={styles.errDetails}>
          <summary>{errors.length} file(s) had issues</summary>
          <ul>
            {errors.map((e, i) => <li key={i}>{e}</li>)}
          </ul>
        </details>
      )}
    </div>
  )
}