import { useState } from 'react'

import preview from '#.storybook/preview'
import { Button } from '#ui/button'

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
 * Once a value arrives, the sweeping bar slides to the start and becomes it.
 */
export const SettlesIntoValue = meta.story({
  render: function Render() {
    const [value, setValue] = useState<number | null>(null)
    return (
      <div style={{ display: 'grid', gap: 12, width: 280 }}>
        <Progress.Root value={value} aria-label="Uploading">
          <Progress.Bar />
        </Progress.Root>
        <Button size="sm" onClick={() => setValue(value === null ? 24 : null)}>
          {value === null ? 'Start' : 'Reset'}
        </Button>
      </div>
    )
  },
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
