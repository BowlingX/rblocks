import type { CSSProperties, ReactNode } from 'react'

import type { ComponentRegistry } from '#cms'

import { type PropsOf, defineComponent, field } from '#schema'

const reset: CSSProperties = {
  margin: 0,
  padding: 0,
  boxSizing: 'border-box',
  fontFamily:
    '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
}

export const mockHeroSchema = defineComponent({
  type: 'hero',
  category: 'Sections',
  props: field.object({
    headline: field.richtext({
      label: 'Headline',
      singleBlock: { tag: 'heading' },
    }),
    subheadline: field.richtext({
      label: 'Subheadline',
      singleBlock: { tag: 'paragraph' },
    }),
    buttonText: field.string({ label: 'Button Text' }),
  }),
  defaultValues: () => ({
    headline: {
      type: 'doc',
      content: [
        {
          type: 'heading',
          attrs: { level: 1 },
          content: [{ type: 'text', text: 'Build Something Amazing' }],
        },
      ],
    },
    subheadline: {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            {
              type: 'text',
              text: 'The fastest way to create modern web experiences with powerful tools.',
            },
          ],
        },
      ],
    },
    buttonText: 'Get Started',
  }),
})

type MockHeroProps = PropsOf<typeof mockHeroSchema>

function MockHero({ headline, subheadline, buttonText }: MockHeroProps) {
  return (
    <section
      style={{
        ...reset,
        background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
        padding: '80px 32px',
        textAlign: 'center',
        color: '#fff',
      }}
    >
      <div
        style={{
          ...reset,
          fontSize: 48,
          fontWeight: 700,
          lineHeight: 1.1,
          marginBottom: 16,
        }}
      >
        {headline}
      </div>
      <div
        style={{
          ...reset,
          fontSize: 20,
          color: '#e0d4f5',
          marginBottom: 32,
          maxWidth: 600,
          marginInline: 'auto',
        }}
      >
        {subheadline}
      </div>
      <button
        type="button"
        style={{
          ...reset,
          background: '#fff',
          color: '#764ba2',
          padding: '12px 32px',
          borderRadius: 8,
          fontWeight: 600,
          fontSize: 16,
          border: 'none',
        }}
      >
        {buttonText || 'Get Started'}
      </button>
    </section>
  )
}

export const mockCardSchema = defineComponent({
  type: 'card',
  category: 'Content',
  props: field.object({
    title: field.string({ label: 'Title' }),
    description: field.richtext({
      label: 'Description',
      singleBlock: { tag: 'paragraph' },
    }),
    badge: field.string({ label: 'Badge' }),
  }),
  defaultValues: () => ({
    title: 'Featured Article',
    description: {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            {
              type: 'text',
              text: 'Discover how modern tools can help you build faster and more efficiently.',
            },
          ],
        },
      ],
    },
    badge: 'New',
  }),
})

type MockCardProps = PropsOf<typeof mockCardSchema>

const imagePlaceholderStyle: CSSProperties = {
  background: 'light-dark(#e5e7eb, #374151)',
  borderRadius: 8,
  height: 140,
  marginBottom: 16,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  color: 'light-dark(#9ca3af, #6b7280)',
  fontSize: 14,
}

const badgeStyle: CSSProperties = {
  ...reset,
  display: 'inline-block',
  background: '#eef2ff',
  color: '#4f46e5',
  padding: '2px 8px',
  borderRadius: 4,
  fontSize: 12,
  fontWeight: 600,
  marginBottom: 8,
}

const cardTitleStyle: CSSProperties = {
  ...reset,
  fontSize: 18,
  fontWeight: 600,
  color: 'light-dark(#111827, #f9fafb)',
  marginBottom: 8,
}

function MockCard({ title, description, badge }: MockCardProps) {
  return (
    <div
      style={{ ...reset, background: 'light-dark(#fff, #1f2937)', padding: 24 }}
    >
      <div style={imagePlaceholderStyle}>Image Placeholder</div>
      {badge && <span style={badgeStyle}>{badge}</span>}
      <h3 style={cardTitleStyle}>{title || 'Card Title'}</h3>
      <div
        style={{
          ...reset,
          fontSize: 14,
          color: 'light-dark(#4b5563, #9ca3af)',
          lineHeight: 1.5,
        }}
      >
        {description}
      </div>
    </div>
  )
}

export const mockBannerSchema = defineComponent({
  type: 'banner',
  category: 'Content',
  props: field.object({
    text: field.richtext({
      label: 'Text',
      singleBlock: { tag: 'paragraph' },
    }),
    variant: field.enum({
      label: 'Variant',
      options: ['info', 'success', 'warning'],
    }),
  }),
  defaultValues: () => ({
    text: {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            {
              type: 'text',
              text: 'Special offer: Get 20% off your first month! ',
            },
            {
              type: 'text',
              marks: [{ type: 'bold' }],
              text: 'Limited time only.',
            },
          ],
        },
      ],
    },
    variant: 'info' as const,
  }),
})

type MockBannerProps = PropsOf<typeof mockBannerSchema>

const bannerColors = {
  info: { bg: '#eff6ff', border: '#3b82f6', text: '#1e40af' },
  success: { bg: '#f0fdf4', border: '#22c55e', text: '#166534' },
  warning: { bg: '#fffbeb', border: '#f59e0b', text: '#92400e' },
}

function MockBanner({ text, variant = 'info' }: MockBannerProps) {
  const colors =
    bannerColors[variant as keyof typeof bannerColors] ?? bannerColors.info
  return (
    <div
      style={{
        ...reset,
        background: colors.bg,
        borderLeft: `4px solid ${colors.border}`,
        padding: '16px 24px',
        color: colors.text,
        fontSize: 15,
        lineHeight: 1.5,
      }}
    >
      {text}
    </div>
  )
}

export const mockStatsSchema = defineComponent({
  type: 'stats',
  props: field.object({
    heading: field.string({ label: 'Heading' }),
    stats: field.array(
      field.object({
        value: field.string({ label: 'Value' }),
        label: field.string({ label: 'Label' }),
      }),
      { label: 'Stats' },
    ),
  }),
  defaultValues: () => ({
    heading: 'Trusted by teams worldwide',
    stats: [
      { value: '10K+', label: 'Active Users' },
      { value: '99.9%', label: 'Uptime' },
      { value: '150+', label: 'Countries' },
      { value: '24/7', label: 'Support' },
    ],
  }),
})

type MockStatsProps = PropsOf<typeof mockStatsSchema>

const EMPTY_STATS: MockStatsProps['stats'] = []

function MockStats({ heading, stats = EMPTY_STATS }: MockStatsProps) {
  return (
    <section
      style={{
        ...reset,
        padding: '64px 32px',
        textAlign: 'center',
        background: 'light-dark(#f9fafb, #111827)',
      }}
    >
      <h2
        style={{
          ...reset,
          fontSize: 28,
          fontWeight: 700,
          color: 'light-dark(#111827, #f9fafb)',
          marginBottom: 48,
        }}
      >
        {heading || 'Stats'}
      </h2>
      <div
        style={{
          display: 'flex',
          justifyContent: 'center',
          gap: 48,
          flexWrap: 'wrap',
        }}
      >
        {stats.map((stat, i) => (
          <div key={i} style={{ minWidth: 120 }}>
            <div
              style={{
                ...reset,
                fontSize: 36,
                fontWeight: 700,
                color: 'light-dark(#4f46e5, #818cf8)',
              }}
            >
              {stat.value}
            </div>
            <div
              style={{
                ...reset,
                fontSize: 14,
                color: 'light-dark(#6b7280, #9ca3af)',
                marginTop: 4,
              }}
            >
              {stat.label}
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}

export const mockSectionSchema = defineComponent({
  type: 'section',
  category: 'Layout',
  props: field.object({
    title: field.string({ label: 'Title' }),
    background: field.enum({
      label: 'Background',
      options: ['light', 'dark', 'accent'],
    }),
  }),
  slots: {
    content: { label: 'Content', allowedTypes: [mockBannerSchema] },
  },
  defaultValues: () => ({
    title: 'Our Features',
    background: 'light' as const,
  }),
  defaultSlots: {
    content: [
      {
        type: 'banner',
        props: {
          variant: 'success',
          text: {
            type: 'doc',
            content: [
              {
                type: 'paragraph',
                content: [
                  {
                    type: 'text',
                    text: 'This is a nested banner inside the section slot.',
                  },
                ],
              },
            ],
          },
        },
      },
    ],
  },
})

type MockSectionProps = PropsOf<typeof mockSectionSchema> & {
  slots?: { content: ReactNode }
}

const lightHeading = 'light-dark(#111827, #f9fafb)'

const sectionThemes: Record<
  NonNullable<MockSectionProps['background']>,
  { section: CSSProperties; heading: string }
> = {
  light: {
    section: { background: 'light-dark(#fff, #1f2937)' },
    heading: lightHeading,
  },
  dark: {
    section: { background: 'light-dark(#111827, #030712)', color: '#f9fafb' },
    heading: '#f9fafb',
  },
  accent: {
    section: { background: 'linear-gradient(135deg, #eef2ff, #e0e7ff)' },
    heading: lightHeading,
  },
}

function MockSection({ title, background = 'light', slots }: MockSectionProps) {
  const theme = sectionThemes[background]
  return (
    <section style={{ ...reset, padding: '48px 32px', ...theme.section }}>
      <h2
        style={{
          ...reset,
          fontSize: 32,
          fontWeight: 700,
          marginBottom: 24,
          textAlign: 'center',
          color: theme.heading,
        }}
      >
        {title || 'Section'}
      </h2>
      <div>{slots?.content}</div>
    </section>
  )
}

type MockSchemaRegistry = {
  hero: typeof mockHeroSchema
  card: typeof mockCardSchema
  banner: typeof mockBannerSchema
  stats: typeof mockStatsSchema
  section: typeof mockSectionSchema
}

export const mockSchemaRegistry: MockSchemaRegistry = {
  hero: mockHeroSchema,
  card: mockCardSchema,
  banner: mockBannerSchema,
  stats: mockStatsSchema,
  section: mockSectionSchema,
}

export const mockComponentRegistry: ComponentRegistry<MockSchemaRegistry> = {
  hero: { schema: mockHeroSchema, component: MockHero },
  card: { schema: mockCardSchema, component: MockCard },
  banner: { schema: mockBannerSchema, component: MockBanner },
  stats: { schema: mockStatsSchema, component: MockStats },
  section: { schema: mockSectionSchema, component: MockSection },
}
