import type { CSSProperties, ReactNode } from 'react'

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

export const storyRegistry = {
  banner: bannerSchema,
  card: cardSchema,
  section: sectionSchema,
  container: containerSchema,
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

export const storyComponentRegistry: ComponentRegistry<typeof storyRegistry> = {
  banner: { schema: bannerSchema, component: Banner },
  card: { schema: cardSchema, component: Card },
  section: { schema: sectionSchema, component: Section },
  container: { schema: containerSchema, component: Container },
}
