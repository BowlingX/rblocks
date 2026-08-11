'use client'

import { CanvasExample } from './canvas-example'
import { quoteCardSchema } from './margin.schema'
import { Panel } from './panel'
import { panelSchema } from './panel.schema'
import { QuoteCard } from './quote-card'
import { Slideshow, slideshowSchema } from './slideshow-snippet'
import { SpacedText } from './spaced-text'
import { spacedTextSchema } from './spacing.schema'

const panelRegistry = {
  panel: { schema: panelSchema, component: Panel },
}

const slideshowRegistry = {
  slideshow: { schema: slideshowSchema, component: Slideshow },
}

const spacedTextRegistry = {
  spacedText: { schema: spacedTextSchema, component: SpacedText },
}

const quoteCardRegistry = {
  quoteCard: { schema: quoteCardSchema, component: QuoteCard },
}

export function PanelActionsExample() {
  return <CanvasExample registry={panelRegistry} height={380} />
}

export function SlideshowApiExample() {
  return <CanvasExample registry={slideshowRegistry} height={400} />
}

export function SpacingKnobsExample() {
  return <CanvasExample registry={spacedTextRegistry} height={460} />
}

export function MarginKnobsExample() {
  return <CanvasExample registry={quoteCardRegistry} height={320} />
}
