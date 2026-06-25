// src/components/ResizeSettings.jsx
import styles from './ResizeSettings.module.css'

export default function ResizeSettings({ settings, onChange, disabled }) {
  const set = (key, val) => onChange({ ...settings, [key]: val })

  return (
    <div className={styles.wrap}>
      {/* Mode toggle */}
      <div className={styles.modeToggle}>
        {['size', 'resolution'].map(m => (
          <button
            key={m}
            className={`${styles.modeBtn} ${settings.mode === m ? styles.active : ''}`}
            onClick={() => set('mode', m)}
            disabled={disabled}
          >
            {m === 'size' ? '⚖ Target File Size' : '↔ Target Resolution'}
          </button>
        ))}
      </div>

      <div className={styles.grid}>
        {/* Output Format */}
        <div className={styles.field}>
          <label>Output Format</label>
          <select value={settings.outputFormat} onChange={e => set('outputFormat', e.target.value)} disabled={disabled}>
            <option value="KEEP">Keep Original</option>
            <option value="JPEG">JPEG</option>
            <option value="PNG">PNG</option>
            <option value="WEBP">WebP</option>
          </select>
        </div>

        {/* Aspect ratio */}
        <div className={styles.field}>
          <label>Aspect Ratio</label>
          <div className={styles.checkRow}>
            <input
              type="checkbox" id="aspect"
              checked={settings.keepAspect}
              onChange={e => set('keepAspect', e.target.checked)}
              disabled={disabled}
            />
            <label htmlFor="aspect" style={{ textTransform: 'none', fontSize: 13, color: 'var(--text)', marginBottom: 0 }}>
              Preserve aspect ratio
            </label>
          </div>
        </div>

        {settings.mode === 'size' ? (
          <>
            <div className={styles.field}>
              <label>Target Size</label>
              <div className={styles.inputRow}>
                <input
                  type="number" min="1" step="1"
                  value={settings.targetSize}
                  onChange={e => set('targetSize', Number(e.target.value))}
                  disabled={disabled}
                  style={{ width: '100%' }}
                />
                <select
                  value={settings.sizeUnit}
                  onChange={e => set('sizeUnit', e.target.value)}
                  disabled={disabled}
                  style={{ width: 80, flexShrink: 0 }}
                >
                  <option value="KB">KB</option>
                  <option value="MB">MB</option>
                </select>
              </div>
            </div>

            <div className={styles.field}>
              <label>Prefer Format (for PNG input)</label>
              <select value={settings.preferFormat} onChange={e => set('preferFormat', e.target.value)} disabled={disabled}>
                <option value="JPEG">JPEG</option>
                <option value="WEBP">WebP</option>
                <option value="PNG">PNG (resize only)</option>
              </select>
            </div>
          </>
        ) : (
          <>
            <div className={styles.field}>
              <label>Resolution Unit</label>
              <select value={settings.resMode} onChange={e => set('resMode', e.target.value)} disabled={disabled}>
                <option value="Pixels">Pixels</option>
                <option value="Centimeters">Centimeters</option>
                <option value="Inches">Inches</option>
              </select>
            </div>

            <div className={styles.field}>
              <label>Width</label>
              <input
                type="number" min="1" step="1"
                value={settings.widthVal}
                onChange={e => set('widthVal', Number(e.target.value))}
                disabled={disabled}
              />
            </div>

            <div className={styles.field}>
              <label>Height</label>
              <input
                type="number" min="1" step="1"
                value={settings.heightVal}
                onChange={e => set('heightVal', Number(e.target.value))}
                disabled={disabled}
              />
            </div>

            {settings.resMode !== 'Pixels' && (
              <div className={styles.field}>
                <label>DPI</label>
                <input
                  type="number" min="72" step="1"
                  value={settings.dpi}
                  onChange={e => set('dpi', Number(e.target.value))}
                  disabled={disabled}
                />
                <p className={styles.hint}>Used to convert {settings.resMode.toLowerCase()} → pixels</p>
              </div>
            )}
          </>
        )}

        {/* PNG warning */}
        {(settings.mode === 'size' && settings.preferFormat === 'PNG') ||
         (settings.outputFormat === 'PNG') ? (
          <div className={styles.notice}>
            ⚠ PNG cannot be quality-compressed — size reduction uses resolution downscaling only.
          </div>
        ) : null}

        {/* DPI note */}
        {settings.resMode !== 'Pixels' && settings.mode === 'resolution' && (
          <div className={styles.notice}>
            ℹ DPI metadata embedding is only reliable for JPEG output (via EXIF). PNG DPI is advisory only.
          </div>
        )}
      </div>
    </div>
  )
}