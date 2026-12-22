import sharp from 'sharp'

/** Room for a 108-megapixel photo; a small file can declare far more and exhaust the memory of the process. */
const MAX_IMAGE_PIXELS = 120_000_000

const TIMEOUT_SECONDS = 60

/** A sharp pipeline that refuses to decode more pixels or run longer than a photo ever needs. */
export const openImage = (bytes: Uint8Array) =>
  sharp(bytes, { limitInputPixels: MAX_IMAGE_PIXELS }).timeout({
    seconds: TIMEOUT_SECONDS,
  })

/** The header of an image, or null once it declares more pixels than `openImage` decodes. */
export async function readImageHeader(bytes: Uint8Array) {
  const header = await sharp(bytes, { limitInputPixels: false }).metadata()
  return header.width * header.height > MAX_IMAGE_PIXELS ? null : header
}
