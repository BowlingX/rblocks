export interface ExifSummary {
  camera?: string
  lens?: string
  aperture?: string
  exposure?: string
  iso?: string
  focalLength?: string
  capturedAt?: string
}

function asText(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined
  const trimmed = value.trim()
  return trimmed === '' ? undefined : trimmed
}

function asNumber(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined
}

function formatCamera(exif: Record<string, unknown>): string | undefined {
  const make = asText(exif['Make'])
  const model = asText(exif['Model'])
  if (!model) return make
  if (!make) return model
  return model.toLowerCase().includes(make.toLowerCase())
    ? model
    : `${make} ${model}`
}

function formatAperture(value: unknown): string | undefined {
  const numeric = asNumber(value)
  if (numeric !== undefined) return `f/${numeric}`
  return asText(value)
}

function formatExposure(value: unknown): string | undefined {
  const numeric = asNumber(value)
  if (numeric !== undefined) {
    if (numeric <= 0) return undefined
    return numeric < 1 ? `1/${Math.round(1 / numeric)} s` : `${numeric} s`
  }
  return asText(value)
}

function formatIso(value: unknown): string | undefined {
  const numeric = asNumber(value)
  if (numeric !== undefined) return String(numeric)
  return asText(value)
}

function formatFocalLength(value: unknown): string | undefined {
  const numeric = asNumber(value)
  if (numeric !== undefined) return `${numeric} mm`
  return asText(value)
}

export function toExifSummary(exif: unknown): ExifSummary | null {
  if (typeof exif !== 'object' || exif === null || Array.isArray(exif)) {
    return null
  }
  const source = exif as Record<string, unknown>
  const summary: ExifSummary = {
    camera: formatCamera(source),
    lens: asText(source['LensModel']),
    aperture: formatAperture(source['FNumber']),
    exposure: formatExposure(source['ExposureTime']),
    iso: formatIso(source['ISO']),
    focalLength: formatFocalLength(source['FocalLength']),
    capturedAt: asText(source['DateTimeOriginal']),
  }
  const hasValue = Object.values(summary).some((value) => value !== undefined)
  return hasValue ? summary : null
}
