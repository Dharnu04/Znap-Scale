// src/lib/zipUtils.js
import JSZip from 'jszip'
import { zipSync, strToU8 } from 'fflate'
import { isImageFile, sanitiseZipEntry } from './validate.js'

export async function extractImagesFromZip(file, onProgress) {
  const zip = await JSZip.loadAsync(file)
  const entries = []
  const names = Object.keys(zip.files)

  let done = 0
  for (const name of names) {
    const entry = zip.files[name]
    if (entry.dir) continue
    const safe = sanitiseZipEntry(name)
    if (!isImageFile(safe)) continue

    const ab = await entry.async('arraybuffer')
    entries.push({ name: safe, arrayBuffer: ab })
    done++
    onProgress?.({ done, total: names.length })
  }
  return entries
}

/**
 * Build a ZIP in memory using fflate (fast, low-mem).
 * files: Array<{ name: string, buffer: Uint8Array }>
 */
export function buildZip(files) {
  const obj = {}
  const nameCount = {}
  for (const { name, buffer } of files) {
    // Deduplicate output names inside ZIP
    const count = nameCount[name] ?? 0
    nameCount[name] = count + 1
    const safeName = count > 0 ? dedupeZipName(name, count) : name
    obj[safeName] = [buffer, { level: 0 }] // store-only for images (already compressed)
  }
  return zipSync(obj)
}

function dedupeZipName(name, n) {
  const dot = name.lastIndexOf('.')
  if (dot === -1) return `${name}-${n}`
  return `${name.slice(0, dot)}-${n}${name.slice(dot)}`
}

export function triggerDownload(uint8, filename) {
  const blob = new Blob([uint8], { type: 'application/zip' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  setTimeout(() => { URL.revokeObjectURL(url); a.remove() }, 2000)
}