import type { ReactNode } from 'react'

import type { Graphic } from '#protocol'

const SVG_NAMESPACE = 'http://www.w3.org/2000/svg'

/** `node` as standalone SVG markup; null when it renders anything but one svg element. Loads the renderer on first use. */
export async function graphicOf(node: ReactNode): Promise<Graphic | null> {
  const { renderToStaticMarkup } = await import('react-dom/server')
  const markup = renderToStaticMarkup(node).trim()
  if (!markup.startsWith('<svg') || !markup.endsWith('</svg>')) return null
  const openingTag = markup.slice(0, markup.indexOf('>'))
  return {
    svg: openingTag.includes('xmlns=')
      ? markup
      : markup.replace('<svg', `<svg xmlns="${SVG_NAMESPACE}"`),
  }
}
