import { defineComponent, field, type PropsOf } from '@rblocks/core/schema'
import {
  ArrowRight,
  Bot,
  Component,
  LayoutGrid,
  Quote,
  Sparkles,
  SquareStack,
  Users,
  Zap,
} from 'lucide-react'

import {
  ctaClasses,
  featureClasses,
  featuresClasses,
  heroClasses,
  quoteClasses,
} from './classes'
import { demoCopy } from './copy'
import { rt } from './richtext'

const ACCENT_PRESETS = [
  { value: '#7c5cff', label: 'Violet' },
  { value: '#0ea5e9', label: 'Sky' },
  { value: '#f97316', label: 'Ember' },
  { value: '#22c55e', label: 'Mint' },
] as const

export const heroSchema = defineComponent({
  type: 'hero',
  displayLabel: 'Hero',
  treeIcon: <Sparkles />,
  defaultValues: () => ({
    eyebrow: rt('inline', demoCopy.hero.eyebrow),
    title: rt('heading', demoCopy.hero.title),
    subtitle: rt('paragraph', demoCopy.hero.subtitle),
    primaryCtaLabel: rt('inline', demoCopy.hero.primaryCta),
    secondaryCtaLabel: rt('inline', demoCopy.hero.secondaryCta),
    accent: '#7c5cff' as const,
    density: 14,
    intensity: 0.9,
    backdrop: 'blocks' as const,
  }),
  props: field.object({
    eyebrow: field.richtext({
      label: 'Eyebrow',
      singleBlock: { tag: 'inline' },
      nodeClasses: { inlineSpan: heroClasses.eyebrow },
    }),
    title: field.richtext({
      label: 'Title',
      singleBlock: { tag: 'heading' },
      nodeClasses: { heading: heroClasses.title },
    }),
    subtitle: field.richtext({
      label: 'Subtitle',
      singleBlock: { tag: 'paragraph' },
      nodeClasses: { paragraph: heroClasses.subtitle },
    }),
    primaryCtaLabel: field.richtext({
      label: 'Primary CTA label',
      singleBlock: { tag: 'inline' },
    }),
    secondaryCtaLabel: field.richtext({
      label: 'Secondary CTA label',
      singleBlock: { tag: 'inline' },
    }),
    accent: field.color({
      label: 'Accent',
      presets: ACCENT_PRESETS,
      presetsOnly: false,
    }),
    density: field.number({ label: 'Blocks across' }),
    intensity: field.number({ label: 'Backdrop intensity' }),
    backdrop: field.enum({ label: 'Backdrop', options: ['blocks', 'flat'] }),
  }),
})

export const featureSchema = defineComponent({
  type: 'feature',
  displayLabel: 'Feature card',
  treeIcon: <SquareStack />,
  defaultValues: () => ({
    icon: 'zap' as const,
    title: rt('inline', 'Feature'),
    body: rt('paragraph', 'Describe the feature in a sentence or two.'),
  }),
  props: field.object({
    icon: field.enum({
      label: 'Icon',
      options: ['zap', 'users', 'bot', 'component'],
    }),
    title: field.richtext({
      label: 'Title',
      singleBlock: { tag: 'inline' },
      nodeClasses: { inlineSpan: featureClasses.title },
    }),
    body: field.richtext({
      label: 'Body',
      singleBlock: { tag: 'paragraph' },
      nodeClasses: { paragraph: featureClasses.body },
    }),
  }),
})

export const featuresSchema = defineComponent({
  type: 'features',
  displayLabel: 'Feature grid',
  treeIcon: <LayoutGrid />,
  defaultValues: () => ({
    title: rt('heading', demoCopy.features.title, 2),
    intro: rt('paragraph', demoCopy.features.intro),
  }),
  props: field.object({
    title: field.richtext({
      label: 'Title',
      singleBlock: { tag: 'heading' },
      nodeClasses: { heading: featuresClasses.title },
    }),
    intro: field.richtext({
      label: 'Intro',
      singleBlock: { tag: 'paragraph' },
      nodeClasses: { paragraph: featuresClasses.intro },
    }),
  }),
  slots: {
    items: { label: 'Cards', allowedTypes: [featureSchema] },
  },
})

export const quoteSchema = defineComponent({
  type: 'quote',
  displayLabel: 'Reader note',
  treeIcon: <Quote />,
  defaultValues: () => ({
    text: rt('paragraph', demoCopy.quote.text),
    author: demoCopy.quote.author,
    role: demoCopy.quote.role,
  }),
  props: field.object({
    text: field.richtext({
      label: 'Text',
      singleBlock: { tag: 'paragraph' },
      nodeClasses: { paragraph: quoteClasses.text },
    }),
    author: field.string({ label: 'Author' }),
    role: field.string({ label: 'Role' }),
  }),
})

export const ctaSchema = defineComponent({
  type: 'cta',
  displayLabel: 'Call to action',
  treeIcon: <ArrowRight />,
  defaultValues: () => ({
    headline: rt('heading', demoCopy.cta.headline, 2),
    command: demoCopy.cta.command,
    buttonLabel: rt('inline', demoCopy.cta.buttonLabel),
  }),
  props: field.object({
    headline: field.richtext({
      label: 'Headline',
      singleBlock: { tag: 'heading' },
      nodeClasses: { heading: ctaClasses.headline },
    }),
    command: field.string({ label: 'Install command' }),
    buttonLabel: field.richtext({
      label: 'Button label',
      singleBlock: { tag: 'inline' },
    }),
  }),
})

export type HeroProps = PropsOf<typeof heroSchema>
export type FeatureProps = PropsOf<typeof featureSchema>
export type FeaturesProps = PropsOf<typeof featuresSchema>
export type QuoteProps = PropsOf<typeof quoteSchema>
export type CtaProps = PropsOf<typeof ctaSchema>

export const FEATURE_ICONS = {
  zap: Zap,
  users: Users,
  bot: Bot,
  component: Component,
} as const
