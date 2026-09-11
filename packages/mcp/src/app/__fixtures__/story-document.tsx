import type { ComponentRegistry, SchemaRegistry } from '@rblocks/core/cms'
import type { StaticDocument } from '@rblocks/core/cms/static'

import { defineComponent, field } from '@rblocks/core/schema'

const bannerSchema = defineComponent({
  type: 'banner',
  displayLabel: 'Banner',
  props: field.object({
    text: field.string({ label: 'Text' }),
  }),
  defaultValues: () => ({ text: 'Banner' }),
})

const cardSchema = defineComponent({
  type: 'card',
  displayLabel: 'Card',
  props: field.object({
    label: field.string({ label: 'Label' }),
  }),
  defaultValues: () => ({ label: 'Card' }),
})

const storyRegistry = {
  banner: bannerSchema,
  card: cardSchema,
} satisfies SchemaRegistry

/** Tall enough that the rendered document exceeds the capped-host stories' 200px limit. */
const CARD_HEIGHT = 240

function Banner({ text }: { text: string }) {
  return <div>{text}</div>
}

function Card({ label }: { label: string }) {
  return <div style={{ minHeight: CARD_HEIGHT }}>{label}</div>
}

export const storyComponentRegistry: ComponentRegistry<typeof storyRegistry> = {
  banner: { schema: bannerSchema, component: Banner },
  card: { schema: cardSchema, component: Card },
}

/** A rendered page for `storyComponentRegistry`: a banner followed by a card. */
export const storyDocument: StaticDocument = {
  root: [
    {
      id: 'n1',
      type: 'banner',
      props: { text: 'Preview banner' },
      children: [],
    },
    {
      id: 'n2',
      type: 'card',
      props: { label: 'Preview card' },
      children: [],
    },
  ],
}
