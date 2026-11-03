import type { ReactNode } from 'react'

import type { Graphic } from '#protocol'

const SVG_NAMESPACE = 'http://www.w3.org/2000/svg'

const ENTITIES: Readonly<Record<string, string>> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  '#x27': "'",
  '#39': "'",
  nbsp: ' ',
}

async function markupOf(node: ReactNode) {
  const { renderToStaticMarkup } = await import('react-dom/server')
  return renderToStaticMarkup(node).trim()
}

function graphicIn(markup: string): Graphic | null {
  if (!markup.startsWith('<svg') || !markup.endsWith('</svg>')) return null
  const openingTag = markup.slice(0, markup.indexOf('>'))
  return {
    svg: openingTag.includes('xmlns=')
      ? markup
      : markup.replace('<svg', `<svg xmlns="${SVG_NAMESPACE}"`),
  }
}

function textIn(markup: string) {
  return markup
    .replaceAll(/<[^>]*>/gu, '')
    .replaceAll(
      /&(amp|lt|gt|quot|#x27|#39|nbsp);/gu,
      (_, name: string) => ENTITIES[name]!,
    )
    .trim()
}

/** `node` as standalone SVG markup; null when it renders anything but one svg element. Loads the renderer on first use. */
export async function graphicOf(node: ReactNode): Promise<Graphic | null> {
  return graphicIn(await markupOf(node))
}

/** A label as native shows it: an icon as standalone SVG markup, anything else as the text it renders. Loads the renderer on first use. */
export async function labelOf(node: ReactNode): Promise<string | Graphic> {
  if (typeof node === 'string') return node
  const markup = await markupOf(node)
  return graphicIn(markup) ?? textIn(markup)
}
