import { expect, within } from 'storybook/test'

import preview from '#.storybook/preview'

import { NodeErrorBoundary } from './node-error-boundary.js'

function BrokenBanner(): never {
  throw new TypeError("Cannot read properties of undefined (reading 'title')")
}

/** What a component that throws while rendering leaves on the editor canvas. */
const meta = preview.meta({
  title: 'CMS/Renderer/NodeErrorBoundary',
  parameters: { layout: 'padded' },
})

export const Crashed = meta.story({
  render: () => (
    <NodeErrorBoundary nodeId="n1" label="Banner" resetKey={null}>
      <BrokenBanner />
    </NodeErrorBoundary>
  ),
  play: async ({ canvasElement }) => {
    const alert = within(canvasElement).getByRole('alert')
    await expect(alert).toHaveTextContent('Banner could not be rendered')
    await expect(alert).toHaveTextContent("reading 'title'")
  },
})
