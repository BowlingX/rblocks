import { useState } from 'react'

import { fn } from 'storybook/test'

import preview from '#.storybook/preview'

import { FloatingBottomBar } from './floating-bottom-bar.js'

/**
 * FloatingBottomBar component for tool selection, zoom, and theme toggle.
 */
const meta = preview.meta({
  title: 'UI/Layout/FloatingBottomBar',
  component: FloatingBottomBar,
  parameters: {
    layout: 'fullscreen',
  },
  args: {
    onZoomIn: fn(),
    onZoomOut: fn(),
    onZoomTo100: fn(),
    onZoomToFit: fn(),
    onToolChange: fn(),
    onDarkModeChange: fn(),
  },
})

/**
 * Default bottom bar
 */
export const Default = meta.story({
  args: {
    zoom: '100%',
    tool: 'select',
    darkMode: false,
  },
  decorators: [
    (Story) => (
      <div style={{ height: '200px' }}>
        <Story />
      </div>
    ),
  ],
})

/**
 * Bottom bar with hand tool selected
 */
export const HandTool = meta.story({
  args: {
    zoom: '100%',
    tool: 'hand',
    darkMode: false,
  },
  decorators: [
    (Story) => (
      <div style={{ height: '200px' }}>
        <Story />
      </div>
    ),
  ],
})

/**
 * Bottom bar in dark mode
 */
export const DarkMode = meta.story({
  args: {
    zoom: '100%',
    tool: 'select',
    darkMode: true,
  },
  decorators: [
    (Story) => (
      <div style={{ height: '200px' }}>
        <Story />
      </div>
    ),
  ],
})

/**
 * Interactive example with working controls
 */
export const Interactive = meta.story({
  render: function InteractiveStory() {
    const [zoom, setZoom] = useState(100)
    const [tool, setTool] = useState<'select' | 'hand'>('select')
    const [darkMode, setDarkMode] = useState(false)

    const handleZoomIn = () => setZoom((z) => Math.min(z + 25, 400))
    const handleZoomOut = () => setZoom((z) => Math.max(z - 25, 25))
    const handleZoomTo100 = () => setZoom(100)
    const handleZoomToFit = () => setZoom(75)

    return (
      <div style={{ height: '200px' }}>
        <FloatingBottomBar
          zoom={`${zoom}%`}
          onZoomIn={handleZoomIn}
          onZoomOut={handleZoomOut}
          onZoomTo100={handleZoomTo100}
          onZoomToFit={handleZoomToFit}
          tool={tool}
          onToolChange={setTool}
          darkMode={darkMode}
          onDarkModeChange={setDarkMode}
        />
      </div>
    )
  },
})
