import {
  type DocumentTypeRegistry,
  defineComponent,
  defineDocument,
  field,
  symbolRef,
} from '#schema'

import type { SchemaRegistry } from '../document.js'

export const textSchema = defineComponent({
  type: 'text',
  props: field.object({
    content: field.string(),
  }),
  defaultValues: () => ({ content: '' }),
})

export const stackSchema = defineComponent({
  type: 'stack',
  props: field.object({
    gap: field.number(),
  }),
  defaultValues: () => ({ gap: 0 }),
  slots: {
    children: { label: 'Children' },
  },
})

export const twoColumnsSchema = defineComponent({
  type: 'twoColumns',
  props: field.object({
    gap: field.string(),
  }),
  defaultValues: () => ({ gap: 'medium' }),
  slots: {
    left: { label: 'Left' },
    right: { label: 'Right' },
  },
})

export const containerSchema = defineComponent({
  type: 'container',
  props: field.object({
    padding: field.number(),
  }),
  defaultValues: () => ({ padding: 0 }),
  slots: {
    content: { label: 'Content', allowedTypes: [textSchema, stackSchema] },
  },
})

export const stackWithDefaultsSchema = defineComponent({
  type: 'stackWithDefaults',
  props: field.object({
    gap: field.number(),
  }),
  defaultValues: () => ({ gap: 0 }),
  slots: {
    children: { label: 'Children' },
  },
  defaultSlots: {
    children: [
      { type: 'text', props: { content: 'Default child 1' } },
      { type: 'text', props: { content: 'Default child 2' } },
    ],
  },
})

export const nestedDefaultsSchema = defineComponent({
  type: 'nestedDefaults',
  props: field.object({
    title: field.string(),
  }),
  defaultValues: () => ({ title: '' }),
  slots: {
    body: { label: 'Body' },
  },
  defaultSlots: {
    body: [{ type: 'stackWithDefaults', props: { gap: 8 } }],
  },
})

export const overrideDefaultsSchema = defineComponent({
  type: 'overrideDefaults',
  props: field.object({
    label: field.string(),
  }),
  defaultValues: () => ({ label: '' }),
  slots: {
    main: { label: 'Main' },
  },
  defaultSlots: {
    main: [
      {
        type: 'stackWithDefaults',
        props: { gap: 16 },
        defaultSlots: {
          children: [{ type: 'text', props: { content: 'Overridden child' } }],
        },
      },
    ],
  },
})

export const coloredSchema = defineComponent({
  type: 'colored',
  props: field.object({
    label: field.string(),
    color: field.string().default('red'),
    opacity: field.number().default(1),
  }),
  defaultValues: () => ({ label: '' }),
})

export const symbolSlotSchema = defineComponent({
  type: 'symbolSlot',
  props: field.object({}),
  slots: {
    content: { label: 'Content', allowedTypes: [textSchema, symbolRef] },
  },
})

export const testRegistry = {
  text: textSchema,
  stack: stackSchema,
  twoColumns: twoColumnsSchema,
  container: containerSchema,
  stackWithDefaults: stackWithDefaultsSchema,
  nestedDefaults: nestedDefaultsSchema,
  overrideDefaults: overrideDefaultsSchema,
  colored: coloredSchema,
  symbolSlot: symbolSlotSchema,
} satisfies SchemaRegistry

export const testDocumentTypes = {
  restrictedPage: defineDocument({
    type: 'restrictedPage',
    meta: field.object({}),
    allowedTypes: [stackSchema, containerSchema],
  }),
  symbolFriendlyPage: defineDocument({
    type: 'symbolFriendlyPage',
    meta: field.object({}),
    allowedTypes: [stackSchema, symbolRef],
  }),
} satisfies DocumentTypeRegistry
