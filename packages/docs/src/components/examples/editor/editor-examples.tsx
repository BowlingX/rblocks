'use client'

import { CanvasExample } from './canvas-example'
import { Panel } from './panel'
import { panelSchema } from './panel.schema'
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

export function PanelActionsExample() {
  return <CanvasExample registry={panelRegistry} height={380} />
}

export function SlideshowApiExample() {
  return <CanvasExample registry={slideshowRegistry} height={400} />
}

export function SpacingKnobsExample() {
  return <CanvasExample registry={spacedTextRegistry} height={460} />
}
