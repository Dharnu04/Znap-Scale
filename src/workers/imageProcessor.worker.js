// Web Worker: image-resizer/src/workers/imageProcessor.worker.js
// Runs off-main-thread. Receives one image at a time, posts back result.

import * as exifr from 'exifr'

// ── EXIF orientation fix ──────────────────────────────────────────────────────
async function getExifOrientation(arrayBuffer) {
  try {
    const result = await exifr.parse(arrayBuffer, { pick: ['Orientation'] })
    return result?.Orientation ?? 1
  } catch {
    return 1
  }
}

function applyOrientation(canvas, ctx, img, orientation) {
  const { width: w, height: h } = canvas
  ctx.save()
  switch (orientation) {
    case 2: ctx.transform(-1, 0, 0, 1, w, 0); break
    case 3: ctx.transform(-1, 0, 0, -1, w, h); break
    case 4: ctx.transform(1, 0, 0, -1, 0, h); break
    case 5: ctx.transform(0, 1, 1, 0, 0, 0); break
    case 6: ctx.transform(0, 1, -1, 0, h, 0); break
    case 7: ctx.transform(0, -1, -1, 0, h, w); break
    case 8: ctx.transform(0, -1, 1, 0, 0, w); break
    default: break
  }
  ctx.drawImage(img, 0, 0)
  ctx.restore()
}

function orientedDimensions(orientation, naturalW, naturalH) {
  return (orientation >= 5 && orientation <= 8)
    ? { w: naturalH, h: naturalW }
    : { w: naturalW, h: naturalH }
}

// ── Unit helpers ──────────────────────────────────────────────────────────────
function cmToPx(cm, dpi) { return Math.max(1, Math.round((cm / 2.54) * dpi)) }
function inToPx(inches, dpi) { return Math.max(1, Math.round(inches * dpi)) }

// ── Resize math ───────────────────────────────────────────────────────────────
function computeTargetDims(srcW, srcH, targetW, targetH, keepAspect) {
  if (!keepAspect) return { w: targetW, h: targetH }
  const ratio = Math.min(targetW / srcW, targetH / srcH)
  return { w: Math.max(1, Math.round(srcW * ratio)), h: Math.max(1, Math.round(srcH * ratio)) }
}

// ── Canvas draw helper ────────────────────────────────────────────────────────
function drawToCanvas(bitmap, orientation, outW, outH, fillWhite) {
  // For orientations 5-8 canvas width/height are swapped before draw
  const swapped = orientation >= 5 && orientation <= 8
  const canvasW = swapped ? outH : outW
  const canvasH = swapped ? outW : outH

  const canvas = new OffscreenCanvas(canvasW, canvasH)
  const ctx = canvas.getContext('2d')

  if (fillWhite) {
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, canvasW, canvasH)
  }

  // Apply orientation transform then draw bitmap scaled to outW×outH
  ctx.save()
  switch (orientation) {
    case 2: ctx.transform(-1, 0, 0, 1, canvasW, 0); break
    case 3: ctx.transform(-1, 0, 0, -1, canvasW, canvasH); break
    case 4: ctx.transform(1, 0, 0, -1, 0, canvasH); break
    case 5: ctx.transform(0, 1, 1, 0, 0, 0); break
    case 6: ctx.transform(0, 1, -1, 0, canvasH, 0); break
    case 7: ctx.transform(0, -1, -1, 0, canvasH, canvasW); break
    case 8: ctx.transform(0, -1, 1, 0, 0, canvasW); break
    default: break
  }
  // Draw bitmap into the (possibly transposed) space
  ctx.drawImage(bitmap, 0, 0, swapped ? outH : outW, swapped ? outW : outH)
  ctx.restore()
  return canvas
}

// ── Binary search quality for JPEG/WebP ──────────────────────────────────────
async function binarySearchQuality(canvas, mimeType, targetBytes, maxIter = 14) {
  let lo = 0.05, hi = 0.95, bestBlob = null
  for (let i = 0; i < maxIter; i++) {
    const mid = (lo + hi) / 2
    const blob = await canvas.convertToBlob({ type: mimeType, quality: mid })
    if (blob.size <= targetBytes) {
      bestBlob = blob
      lo = mid
    } else {
      hi = mid
    }
    if (hi - lo < 0.01) break
  }
  if (!bestBlob) {
    bestBlob = await canvas.convertToBlob({ type: mimeType, quality: 0.05 })
  }
  return bestBlob
}

// ── Sanitise filename ─────────────────────────────────────────────────────────
function sanitiseName(name) {
  return name
    .replace(/[/\\?%*:|"<>]/g, '-')
    .replace(/\s+/g, '_')
    .replace(/-{2,}/g, '-')
    .trim()
}

// ── Main message handler ──────────────────────────────────────────────────────
self.onmessage = async (e) => {
  const { id, arrayBuffer, fileName, settings } = e.data
  const {
    mode,           // 'size' | 'resolution'
    outputFormat,   // 'KEEP' | 'JPEG' | 'PNG' | 'WEBP'
    keepAspect,
    // size mode
    targetBytes,
    preferFormat,   // 'JPEG' | 'WEBP' | 'PNG'
    // resolution mode
    resMode,        // 'Pixels' | 'Centimeters' | 'Inches'
    widthVal,
    heightVal,
    dpi,
    // naming
    namingPrefix,   // '' = use original name
    seqIndex,       // zero-based sequential index
  } = settings

  try {
    // 1. EXIF orientation
    const orientation = await getExifOrientation(arrayBuffer)

    // 2. Create ImageBitmap
    const blob0 = new Blob([arrayBuffer])
    let bitmap
    try {
      bitmap = await createImageBitmap(blob0)
    } catch {
      throw new Error('Cannot decode image (unsupported or corrupt)')
    }

    const { w: naturalW, h: naturalH } = orientedDimensions(orientation, bitmap.width, bitmap.height)

    // 3. Determine output format
    const ext = fileName.split('.').pop().toLowerCase()
    let fmt = outputFormat === 'KEEP'
      ? (ext === 'jpg' ? 'jpeg' : ext === 'webp' ? 'webp' : 'jpeg') // bmp/unknown → jpeg
      : outputFormat.toLowerCase()
    if (fmt === 'bmp') fmt = 'jpeg' // BMP output not supported, fallback
    const mimeOut = `image/${fmt}`

    // 4. Transparent PNG → JPEG needs white fill
    const needsWhiteFill = (ext === 'png' || ext === 'webp') && (fmt === 'jpeg')

    let resultBlob

    if (mode === 'size') {
      // --- Target file size mode ---
      const pFmt = (fmt === 'png' && preferFormat !== 'PNG')
        ? preferFormat.toLowerCase()
        : fmt
      const pMime = `image/${pFmt}`

      if (pFmt === 'png') {
        // PNG: lossless — just draw at native res, can't quality-compress
        const canvas = drawToCanvas(bitmap, orientation, naturalW, naturalH, false)
        resultBlob = await canvas.convertToBlob({ type: 'image/png' })
        // If still too big, shrink resolution
        if (resultBlob.size > targetBytes) {
          const scale = Math.sqrt(targetBytes / resultBlob.size) * 0.95
          const sw = Math.max(1, Math.round(naturalW * scale))
          const sh = Math.max(1, Math.round(naturalH * scale))
          const canvas2 = drawToCanvas(bitmap, orientation, sw, sh, false)
          resultBlob = await canvas2.convertToBlob({ type: 'image/png' })
        }
      } else {
        // JPEG / WebP: binary search quality
        const canvas = drawToCanvas(bitmap, orientation, naturalW, naturalH, needsWhiteFill || pFmt === 'jpeg')
        resultBlob = await binarySearchQuality(canvas, pMime, targetBytes)
      }
      fmt = pFmt // update fmt for extension
    } else {
      // --- Target resolution mode ---
      let targetW, targetH
      if (resMode === 'Pixels') {
        targetW = Math.round(widthVal); targetH = Math.round(heightVal)
      } else if (resMode === 'Centimeters') {
        targetW = cmToPx(widthVal, dpi); targetH = cmToPx(heightVal, dpi)
      } else {
        targetW = inToPx(widthVal, dpi); targetH = inToPx(heightVal, dpi)
      }
      const { w: outW, h: outH } = computeTargetDims(naturalW, naturalH, targetW, targetH, keepAspect)
      const canvas = drawToCanvas(bitmap, orientation, outW, outH, needsWhiteFill || fmt === 'jpeg')

      if (fmt === 'png') {
        resultBlob = await canvas.convertToBlob({ type: 'image/png' })
      } else {
        resultBlob = await canvas.convertToBlob({ type: mimeOut, quality: 0.88 })
      }
    }

    bitmap.close()

    // 5. Build output filename
    const seqStr = String(seqIndex + 1).padStart(2, '0')
    const baseName = namingPrefix
      ? sanitiseName(namingPrefix)
      : sanitiseName(fileName.replace(/\.[^.]+$/, ''))
    const outFileName = `${baseName}-${seqStr}.${fmt === 'jpeg' ? 'jpg' : fmt}`

    // 6. Read result as ArrayBuffer
    const outBuffer = await resultBlob.arrayBuffer()

    self.postMessage({ id, ok: true, outBuffer, outFileName, origSize: arrayBuffer.byteLength, outSize: outBuffer.byteLength }, [outBuffer])
  } catch (err) {
    self.postMessage({ id, ok: false, error: err.message })
  }
}