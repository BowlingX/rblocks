import type { ReactNode } from 'react'

import { renderToStaticMarkup } from 'react-dom/server'

import type { Graphic } from '#protocol'

const SVG_NAMESPACE = 'http://www.w3.org/2000/svg'

/** `node` as standalone SVG markup; null when it renders anything but one svg element. */
export function graphicOf(node: ReactNode): Graphic | null {
  const markup = renderToStaticMarkup(node).trim()
  if (!markup.startsWith('<svg') || !markup.endsWith('</svg>')) return null
  const openingTag = markup.slice(0, markup.indexOf('>'))
  return {
    svg: openingTag.includes('xmlns=')
      ? markup
      : markup.replace('<svg', `<svg xmlns="${SVG_NAMESPACE}"`),
  }
}
