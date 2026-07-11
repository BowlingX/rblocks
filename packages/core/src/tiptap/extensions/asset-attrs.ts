import type { AssetKind } from '#cms/assets/delivery-config.js'

export interface AssetNodeAttrs {
  id: string | null
  kind: AssetKind
  width: number | null
  height: number | null
  thumbhash: string | null
}

export function toKind(value: unknown): AssetKind {
  return value === 'image' || value === 'video' ? value : 'other'
}

export function toDimension(value: unknown): number | null {
  const parsed = typeof value === 'string' ? Number(value) : value
  return typeof parsed === 'number' && Number.isFinite(parsed) ? parsed : null
}

export function dataAttribute(
  key: string,
  htmlName: string,
  parse: (raw: string | null) => unknown = (raw) => raw,
) {
  return {
    default: null,
    parseHTML: (element: HTMLElement) => parse(element.getAttribute(htmlName)),
    renderHTML: (attributes: Record<string, unknown>) => {
      const value = attributes[key]
      return value == null ? {} : { [htmlName]: String(value) }
    },
  }
}
