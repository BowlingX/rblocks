'use client'

import { expect, waitFor, within } from 'storybook/test'

import preview from '#.storybook/preview'

import { RemoteEditingIndicator } from './remote-editing-indicator.js'

const noop = () => {}

const meta = preview.meta({
  title: 'Editor/Remote Editing Indicator',
  component: RemoteEditingIndicator,
  parameters: { layout: 'fullscreen' },
})

/**
 * Markers over a node rect and a field-sized rect nested inside it, each with
 * its participant chip, plus a second participant color. Markers are
 * decorative and never intercept pointer events.
 */
export const Markers = meta.story({
  render: () => (
    <div aria-hidden="true">
      <RemoteEditingIndicator
        transitionKey="marker"
        onExited={noop}
        rect={{ top: 96, left: 120, width: 420, height: 240 }}
        color="#7c3aed"
        phase="active"
        label="Ada via Agent"
      />
      <RemoteEditingIndicator
        transitionKey="marker"
        onExited={noop}
        rect={{ top: 148, left: 152, width: 320, height: 44 }}
        color="#0e7490"
        phase="active"
        label="Grace"
      />
      <RemoteEditingIndicator
        transitionKey="marker"
        onExited={noop}
        rect={{ top: 400, left: 200, width: 280, height: 120 }}
        color="#0e7490"
        phase="active"
        label="Grace"
      />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const indicators = canvas.getAllByTestId('remote-editing-indicator')
    expect(indicators).toHaveLength(3)
    for (const indicator of indicators) {
      expect(getComputedStyle(indicator).pointerEvents).toBe('none')
    }
    expect(indicators[0]).toHaveTextContent('Ada via Agent')
    expect(indicators[1]).toHaveTextContent('Grace')
  },
})

/**
 * The `exiting` phase fades the marker out via an opacity transition while
 * `active` markers stay fully visible.
 */
export const Phases = meta.story({
  render: () => (
    <div aria-hidden="true">
      <RemoteEditingIndicator
        transitionKey="marker"
        onExited={noop}
        rect={{ top: 96, left: 120, width: 320, height: 160 }}
        color="#7c3aed"
        phase="active"
        label="Active"
      />
      <RemoteEditingIndicator
        transitionKey="marker"
        onExited={noop}
        rect={{ top: 300, left: 120, width: 320, height: 160 }}
        color="#7c3aed"
        phase="exiting"
        label="Exiting"
      />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const [active, exiting] = within(canvasElement).getAllByTestId(
      'remote-editing-indicator',
    )
    await waitFor(() => {
      expect(Number.parseFloat(getComputedStyle(active!).opacity)).toBe(1)
      expect(Number.parseFloat(getComputedStyle(exiting!).opacity)).toBe(0)
    })
  },
})
