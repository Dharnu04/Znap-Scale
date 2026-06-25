# SnapScale

SnapScale is a lightweight image resizing and compression tool built for batch image processing. It supports multiple image uploads, ZIP uploads, target file size compression, resolution resizing, preview, and ZIP download.

## Features

- Upload multiple images
- Upload ZIP files containing images
- Resize by target file size
- Resize by target resolution
- Supports pixels, centimetres, and inches
- DPI-based size conversion
- Preserve aspect ratio
- Convert output format
- Batch processing
- Preview converted images
- Download all resized images as a ZIP

## Supported Formats

- PNG
- JPEG
- JPG
- WebP
- BMP

## Tech Stack

- Next.js
- React
- TypeScript
- Tailwind CSS
- JSZip
- Canvas API
- FileSaver

## Why Client-Side?

SnapScale is designed to process images directly in the browser.

This means:

- No server upload
- No Vercel API file-size limits
- Better privacy
- Faster processing for users
- Works well with large ZIP files

## Planned Improvements

- Web Worker processing
- EXIF orientation handling
- Better large ZIP memory management
- Before/after preview
- Advanced filename formatting
- Optional Sharp API for premium server-side processing

## Installation

```bash
git clone https://github.com/your-username/snapscale.git
cd snapscale
npm install
npm run dev
