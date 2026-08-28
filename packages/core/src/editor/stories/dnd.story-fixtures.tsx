import { type CSSProperties, type ReactNode, useMemo } from 'react'

import type { StaticDocument } from '#cms/static'

import { type ComponentRegistry, type SchemaRegistry } from '#cms'
import { defineComponent, field } from '#schema'

export const bannerSchema = defineComponent({
  type: 'banner',
  displayLabel: 'Banner',
  props: field.object({
    text: field.string({ label: 'Text' }),
  }),
  defaultValues: () => ({ text: 'Banner' }),
})

export const cardSchema = defineComponent({
  type: 'card',
  displayLabel: 'Card',
  props: field.object({
    label: field.string({ label: 'Label' }),
  }),
  defaultValues: () => ({ label: 'Card' }),
})

export const sectionSchema = defineComponent({
  type: 'section',
  displayLabel: 'Section',
  props: field.object({
    title: field.string({ label: 'Title' }),
  }),
  defaultValues: () => ({ title: 'Section' }),
  slots: {
    content: { label: 'Content', allowedTypes: [bannerSchema, cardSchema] },
  },
})

export const containerSchema = defineComponent({
  type: 'container',
  displayLabel: 'Container',
  props: field.object({
    title: field.string({ label: 'Title' }),
  }),
  defaultValues: () => ({ title: 'Container' }),
  slots: {
    items: { label: 'Items' },
  },
})

export const slideSchema = defineComponent({
  type: 'slide',
  displayLabel: 'Slide',
  props: field.object({
    label: field.string({ label: 'Label' }),
    parked: field.number({ label: 'Parked offset (%)' }),
  }),
  defaultValues: () => ({ label: 'Slide', parked: 0 }),
})

export const sliderSchema = defineComponent({
  type: 'slider',
  displayLabel: 'Slider',
  props: field.object({
    title: field.string({ label: 'Title' }),
  }),
  defaultValues: () => ({ title: 'Slider' }),
  slots: {
    slides: { label: 'Slides', allowedTypes: [slideSchema] },
  },
})

export const storyRegistry = {
  banner: bannerSchema,
  card: cardSchema,
  section: sectionSchema,
  container: containerSchema,
  slide: slideSchema,
  slider: sliderSchema,
} satisfies SchemaRegistry

const bannerStyle: CSSProperties = {
  padding: 16,
  background: '#2563eb',
  color: 'white',
  textAlign: 'center',
}

const cardStyle: CSSProperties = {
  padding: 12,
  background: 'white',
  border: '1px solid #d1d5db',
  borderRadius: 6,
  margin: '4px 0',
}

const sectionStyle: CSSProperties = {
  padding: 24,
  background: '#f3f4f6',
  margin: '8px 0',
}

const sectionTitleStyle: CSSProperties = { margin: 0 }

function Banner({ text }: { text: string }) {
  return <div style={bannerStyle}>{text}</div>
}

function Card({ label }: { label: string }) {
  return <div style={cardStyle}>{label}</div>
}

function Section({
  title,
  slots,
}: {
  title: string
  slots: { content: ReactNode }
}) {
  return (
    <section style={sectionStyle}>
      <h2 style={sectionTitleStyle}>{title}</h2>
      {slots.content}
    </section>
  )
}

const containerStyle: CSSProperties = {
  padding: 24,
  background: '#ede9fe',
  margin: '8px 0',
}

function Container({
  title,
  slots,
}: {
  title: string
  slots: { items: ReactNode }
}) {
  return (
    <section style={containerStyle}>
      <h2 style={sectionTitleStyle}>{title}</h2>
      {slots.items}
    </section>
  )
}

const sliderStyle: CSSProperties = {
  position: 'relative',
  height: 240,
  overflow: 'hidden',
}

const sliderTrackStyle: CSSProperties = { display: 'flex', height: '100%' }

function Slider({ slots }: { title: string; slots: { slides: ReactNode } }) {
  return (
    <section style={sliderStyle}>
      <div data-slider-track="" style={sliderTrackStyle}>
        {slots.slides}
      </div>
    </section>
  )
}

function Slide({ label, parked }: { label: string; parked: number }) {
  const style = useMemo<CSSProperties>(
    () => ({
      flex: '0 0 100%',
      minWidth: 0,
      height: '100%',
      background: '#0ea5e9',
      color: 'white',
      transform: `translateX(${parked}%)`,
      opacity: parked === 0 ? 1 : 0,
      pointerEvents: parked === 0 ? 'auto' : 'none',
    }),
    [parked],
  )
  return <section style={style}>{label}</section>
}

export const storyComponentRegistry: ComponentRegistry<typeof storyRegistry> = {
  banner: { schema: bannerSchema, component: Banner },
  card: { schema: cardSchema, component: Card },
  section: { schema: sectionSchema, component: Section },
  container: { schema: containerSchema, component: Container },
  slide: { schema: slideSchema, component: Slide },
  slider: { schema: sliderSchema, component: Slider },
}

/** A rendered page for `storyComponentRegistry`: banner, then a section with one card. */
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
      type: 'section',
      props: { title: 'Preview section' },
      children: [
        {
          id: 'n2:content',
          type: '$slot',
          slotName: 'content',
          props: {},
          children: [
            {
              id: 'n3',
              type: 'card',
              props: { label: 'Preview card' },
              children: [],
            },
          ],
        },
      ],
    },
  ],
}
