// src/lib/validate.js

export const SUPPORTED_EXTS = ['jpg', 'jpeg', 'png', 'webp', 'bmp']
export const MAX_FILES = 500
export const MAX_ZIP_MB = 500

export function getExt(name) {
  return name.split('.').pop().toLowerCase()
}

export function isImageFile(name) {
  return SUPPORTED_EXTS.includes(getExt(name))
}

export function validateFiles(files) {
  const errors = []
  const valid = []
  const seen = new Map() // basename → count for dedup

  for (const f of files) {
    const ext = getExt(f.name)
    if (!SUPPORTED_EXTS.includes(ext)) {
      errors.push(`"${f.name}" — unsupported format (.${ext})`)
      continue
    }
    if (f.size === 0) {
      errors.push(`"${f.name}" — file is empty`)
      continue
    }

    // Deduplicate names
    const base = f.name
    const count = seen.get(base) ?? 0
    seen.set(base, count + 1)
    const dedupName = count > 0 ? deduplicateName(base, count) : base

    valid.push({ file: f, name: dedupName, origName: base })
  }

  if (valid.length > MAX_FILES) {
    errors.push(`Too many files (${valid.length}). Maximum is ${MAX_FILES}.`)
    return { valid: valid.slice(0, MAX_FILES), errors }
  }

  return { valid, errors }
}

export function deduplicateName(name, n) {
  const dot = name.lastIndexOf('.')
  if (dot === -1) return `${name}-${n}`
  return `${name.slice(0, dot)}-${n}${name.slice(dot)}`
}

export function sanitiseZipEntry(name) {
  // Strip leading slashes / directory traversal
  return name
    .replace(/^[./\\]+/, '')
    .replace(/\.\.[/\\]/g, '')
    .split(/[/\\]/)
    .pop() // take basename only
}

export function formatBytes(b) {
  if (b < 1024) return `${b} B`
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`
  return `${(b / (1024 * 1024)).toFixed(2)} MB`
}