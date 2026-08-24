import type { ComponentType } from 'react'

import { expect, waitFor } from 'storybook/test'

import preview from '#.storybook/preview'

import {
  MockCard,
  MockHero,
  MockPricing,
} from './component-preview.fixtures.js'
import { ComponentPreview } from './component-preview.js'

type AnyComponent = ComponentType<Record<string, unknown>>

/**
 * Renders a CMS component inside a scaled-down iframe preview.
 * The component is rendered at a simulated viewport width and scaled
 * to fit the container.
 */
const meta = preview.meta({
  title: 'UI/ComponentPreview',
  component: ComponentPreview,
  parameters: {
    layout: 'centered',
  },
})

/**
 * Hero component scaled down from 1024px viewport
 */
export const Default = meta.story({
  args: {
    component: MockHero as AnyComponent,
    data: {
      title: 'Welcome to Our Platform',
      subtitle: 'Build something amazing with our powerful tools.',
    },
    style: { width: 400, height: 225 },
  },
  play: async ({ canvasElement }) => {
    const iframe = canvasElement.querySelector('iframe')
    expect(iframe).not.toBeNull()

    await waitFor(() => {
      expect(iframe!.contentDocument?.body.textContent).toContain(
        'Welcome to Our Platform',
      )
    })

    expect(iframe!.contentDocument!.URL).toBe('about:srcdoc')
    expect(iframe!.sandbox.value).toBe('allow-same-origin allow-forms')
  },
})

/**
 * Preview with dark color scheme
 */
export const DarkColorScheme = meta.story({
  args: {
    component: MockHero as AnyComponent,
    data: {
      title: 'Dark Mode Preview',
      subtitle: 'Components render with dark color scheme.',
    },
    colorScheme: 'dark',
    style: { width: 400, height: 225 },
  },
})

/**
 * Card component in a smaller preview area
 */
export const Card = meta.story({
  args: {
    component: MockCard as AnyComponent,
    data: {
      title: 'Featured Project',
      description: 'A brief description of this amazing project.',
    },
    style: { width: 300, height: 250 },
  },
})

/**
 * Pricing component in a tall preview area
 */
export const Pricing = meta.story({
  args: {
    component: MockPricing as AnyComponent,
    data: {
      plan: 'Pro',
      price: '$29',
      features: ['10 projects', 'Unlimited users', 'Priority support'],
    },
    style: { width: 300, height: 350 },
  },
})

/**
 * Narrow mobile viewport simulation (375px)
 */
export const MobileViewport = meta.story({
  args: {
    component: MockHero as AnyComponent,
    data: {
      title: 'Mobile-First Design',
      subtitle: 'Responsive at every breakpoint.',
    },
    viewportWidth: 375,
    style: { width: 300, height: 400 },
  },
})

/**
 * Grid layout simulating the "add components" popover
 */
export const PreviewGrid = meta.story({
  render: () => (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(3, 280px)',
        gap: 16,
      }}
    >
      <ComponentPreview
        component={MockHero}
        data={{
          title: 'Hero Section',
          subtitle: 'A powerful hero component.',
        }}
        style={{ width: 280, height: 158, background: '#f5f5f5' }}
      />
      <ComponentPreview
        component={MockCard}
        data={{
          title: 'Card Component',
          description: 'A versatile card layout.',
        }}
        style={{ width: 280, height: 158, background: '#f5f5f5' }}
      />
      <ComponentPreview
        component={MockPricing}
        data={{
          plan: 'Pro',
          price: '$29',
          features: ['10 projects', 'Unlimited users'],
        }}
        style={{ width: 280, height: 158, background: '#f5f5f5' }}
      />
    </div>
  ),
})
