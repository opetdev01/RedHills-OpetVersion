/**
 * A new picture made ready in the browser before it is sent (2026-12-23): cut
 * to the shape of the one it replaces, about its centre, and drawn at the size
 * the server makes from it, so the client can pick any render and it fits.
 * Never larger than the server takes, never smaller than the picture it
 * replaces: that one is refused here, saying the size needed.
 */

/** The engine's ceiling on a side, which its picture maker refuses above (map-engine, edit/picture-check MOST_SIDE). */
export const MOST_SIDE = 8000
/** The engine's ceiling on an upload, in bytes (map-engine/api/edit-pictures MOST_UPLOAD_BYTES). */
export const MOST_UPLOAD_BYTES = 3 * 1024 * 1024

type Size = { width: number; height: number }

export type Prepared = { ok: true; image: string } | { ok: false; needed: Size } | { ok: false; unreadable: true } | { ok: false; heavy: true }

/** A picture's own size, as the browser reads it. */
export function sizeOf(url: string): Promise<Size | undefined> {
  return new Promise((resolve) => {
    const image = new Image()
    image.onload = () => resolve({ width: image.naturalWidth, height: image.naturalHeight })
    image.onerror = () => resolve(undefined)
    image.src = url
  })
}

/**
 * The chosen file as base64 WebP, the shape of `least` and at least its size,
 * at most `want` wide; or why it cannot be.
 */
export async function prepare(file: File, least: Size, want: Size): Promise<Prepared> {
  const url = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = url
    await image.decode().catch(() => undefined)
    if (!image.naturalWidth) return { ok: false, unreadable: true }
    const aspect = least.width / least.height
    // The largest piece of the new picture in that shape, about its centre.
    const cutWidth = Math.min(image.naturalWidth, image.naturalHeight * aspect)
    const cutHeight = cutWidth / aspect
    if (cutWidth < least.width || cutHeight < least.height) return { ok: false, needed: least }
    const widest = Math.round(Math.min(cutWidth, want.width, MOST_SIDE, MOST_SIDE * aspect))
    /*
     * Fine first; when that is too heavy to send, a little less fine, then a little
     * narrower, never narrower than the picture it replaces. The server draws every
     * size afresh from it.
     */
    for (let width = widest; width >= least.width; width = width === least.width ? 0 : Math.max(least.width, Math.round(width * 0.85))) {
      const height = Math.round(width / aspect)
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const context = canvas.getContext('2d')
      if (!context) return { ok: false, unreadable: true }
      context.imageSmoothingQuality = 'high'
      context.drawImage(image, (image.naturalWidth - cutWidth) / 2, (image.naturalHeight - cutHeight) / 2, cutWidth, cutHeight, 0, 0, width, height)
      for (const quality of [0.9, 0.8, 0.7]) {
        const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/webp', quality))
        if (blob && blob.size <= MOST_UPLOAD_BYTES) return { ok: true, image: await base64(blob) }
      }
    }
    return { ok: false, heavy: true }
  } finally {
    URL.revokeObjectURL(url)
  }
}

function base64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result).replace(/^data:[^,]*,/, ''))
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
}
