import preview from '#.storybook/preview'

import * as Progress from './namespace.js'

/**
 * Determinate and indeterminate progress indication built on Base UI
 * Progress. Compose granular parts (`Root`, `Track`, `Indicator`, `Label`,
 * `Value`) or use the `Bar` convenience for the common track + indicator
 * pairing.
 */
const meta = preview.meta({
  title: 'UI/Progress',
  component: Progress.Root,
  parameters: {
    layout: 'centered',
    a11y: { test: 'error' },
  },
})

/**
 * The common composition: a labelled bar with the formatted value.
 */
export const Default = meta.story({
  render: () => (
    <Progress.Root value={64} style={{ width: 280 }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          marginBottom: 4,
        }}
      >
        <Progress.Label>Uploading</Progress.Label>
        <Progress.Value />
      </div>
      <Progress.Bar />
    </Progress.Root>
  ),
})

/**
 * Unknown duration: `value={null}` renders the sweeping indeterminate state.
 */
export const Indeterminate = meta.story({
  render: () => (
    <Progress.Root value={null} aria-label="Processing" style={{ width: 280 }}>
      <Progress.Bar />
    </Progress.Root>
  ),
})

/**
 * The thicker `md` size for standalone contexts.
 */
export const MediumSize = meta.story({
  render: () => (
    <Progress.Root value={32} aria-label="Progress" style={{ width: 280 }}>
      <Progress.Bar size="md" />
    </Progress.Root>
  ),
})

/**
 * Failure tone for operations that ended in an error.
 */
export const Destructive = meta.story({
  render: () => (
    <Progress.Root value={45} aria-label="Upload failed" style={{ width: 280 }}>
      <Progress.Bar tone="destructive" />
    </Progress.Root>
  ),
})
