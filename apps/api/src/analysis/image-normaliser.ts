import { logger } from '../logger.js'

export interface NormalizedImage {
  /** Data URL ready for the vision provider. */
  dataUrl: string
  mimetype: string
  width: number
  height: number
}

const MAX_DIMENSION = 1600

type SharpFn = typeof import('sharp') extends { default: infer D } ? D : never

// Load sharp lazily and tolerate its absence. sharp is a native module; if it
// cannot be loaded in a given environment the API must still run — image
// inputs then simply resolve to "no image" instead of crashing the process.
let sharpCache: SharpFn | null | undefined

async function getSharp(): Promise<SharpFn | null> {
  if (sharpCache !== undefined) return sharpCache
  try {
    const mod = await import('sharp')
    sharpCache = (mod.default ?? mod) as unknown as SharpFn
  } catch (err) {
    logger.warn(
      { err: err instanceof Error ? err.message : '?' },
      'sharp unavailable — image normalisation disabled'
    )
    sharpCache = null
  }
  return sharpCache
}

/**
 * Normalise an image for model ingestion: decode in memory, validate MIME,
 * resize to a bounded dimension, and strip metadata. Returns null when the
 * input is not a supported image or when sharp is unavailable.
 */
export async function normaliseImage(
  raw: Buffer | string,
  maxBytes: number
): Promise<NormalizedImage | null> {
  try {
    const sharp = await getSharp()
    if (!sharp) return null
    const buf = Buffer.isBuffer(raw) ? raw : Buffer.from(raw, 'base64')
    if (buf.byteLength === 0 || buf.byteLength > maxBytes) return null
    const image = sharp(buf, { failOn: 'error' })
    const meta = await image.metadata()
    if (!meta.width || !meta.height || !meta.format) return null
    if (!['jpeg', 'png', 'webp', 'gif', 'tiff', 'avif', 'svg'].includes(meta.format)) return null

    const resized = await image
      .rotate() // honour EXIF orientation (metadata is dropped afterwards)
      .resize({ width: MAX_DIMENSION, height: MAX_DIMENSION, fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality: 82 })
      .toBuffer()

    const outMeta = await sharp(resized).metadata()
    return {
      dataUrl: `data:image/jpeg;base64,${resized.toString('base64')}`,
      mimetype: 'image/jpeg',
      width: outMeta.width ?? 0,
      height: outMeta.height ?? 0
    }
  } catch (err) {
    logger.debug({ err: err instanceof Error ? err.message : '?' }, 'image normalisation failed')
    return null
  }
}
