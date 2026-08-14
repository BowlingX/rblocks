import { useState } from 'react'

import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Hand,
  Moon,
  MousePointer,
  Sun,
} from 'lucide-react'

import preview from '#.storybook/preview'
import { ToggleButton } from '#ui/toggle-button'
import { ToggleGroup } from '#ui/toggle-group'
import { ZoomIndicator } from '#ui/zoom-indicator'

import { Toolbar } from './index.js'

/**
 * An accessible toolbar with roving keyboard navigation.
 * Wraps @base-ui/react Toolbar with default styling.
 */
const meta = preview.meta({
  title: 'UI/Toolbar',
  component: Toolbar.Root,
  parameters: {
    layout: 'centered',
  },
})

/**
 * `flat` keeps the surface and border but drops the shadow, for a toolbar that
 * sits inside a panel of its own rather than floating over content.
 */
export const Flat = meta.story({
  render: () => (
    <Toolbar.Root variant="flat" aria-label="Text formatting">
      <ToggleGroup.Root defaultValue={['left']}>
        <Toolbar.Button
          render={
            <ToggleGroup.Item
              value="left"
              icon={<AlignLeft />}
              aria-label="Align left"
            />
          }
        />
        <Toolbar.Button
          render={
            <ToggleGroup.Item
              value="center"
              icon={<AlignCenter />}
              aria-label="Align center"
            />
          }
        />
      </ToggleGroup.Root>
    </Toolbar.Root>
  ),
})

/**
 * Basic toolbar with icon buttons
 */
export const Default = meta.story({
  render: () => (
    <Toolbar.Root aria-label="Text formatting">
      <ToggleGroup.Root defaultValue={['left']}>
        <Toolbar.Button
          render={
            <ToggleGroup.Item
              value="left"
              icon={<AlignLeft />}
              aria-label="Align left"
            />
          }
        />
        <Toolbar.Button
          render={
            <ToggleGroup.Item
              value="center"
              icon={<AlignCenter />}
              aria-label="Align center"
            />
          }
        />
        <Toolbar.Button
          render={
            <ToggleGroup.Item
              value="right"
              icon={<AlignRight />}
              aria-label="Align right"
            />
          }
        />
      </ToggleGroup.Root>
    </Toolbar.Root>
  ),
})

/**
 * Toolbar with groups separated by dividers
 */
export const WithGroups = meta.story({
  render: () => (
    <Toolbar.Root aria-label="Editor toolbar">
      <ToggleGroup.Root defaultValue={['pointer']}>
        <Toolbar.Button
          render={
            <ToggleGroup.Item
              value="pointer"
              icon={<MousePointer />}
              aria-label="Select tool"
            />
          }
        />
        <Toolbar.Button
          render={
            <ToggleGroup.Item
              value="hand"
              icon={<Hand />}
              aria-label="Hand tool"
            />
          }
        />
      </ToggleGroup.Root>

      <Toolbar.Separator />

      <Toolbar.Button
        render={
          <ToggleButton
            icon={<Sun />}
            activeIcon={<Moon />}
            aria-label="Toggle dark mode"
          />
        }
      />
    </Toolbar.Root>
  ),
})

/**
 * Toolbar with ZoomIndicator menu integration
 */
export const WithZoomIndicator = meta.story({
  render: function WithZoomIndicatorStory() {
    const [zoom, setZoom] = useState(100)

    return (
      <Toolbar.Root aria-label="Canvas toolbar">
        <ToggleGroup.Root defaultValue={['pointer']}>
          <Toolbar.Button
            render={
              <ToggleGroup.Item
                value="pointer"
                icon={<MousePointer />}
                aria-label="Select tool"
              />
            }
          />
          <Toolbar.Button
            render={
              <ToggleGroup.Item
                value="hand"
                icon={<Hand />}
                aria-label="Hand tool"
              />
            }
          />
        </ToggleGroup.Root>

        <Toolbar.Separator />

        <ZoomIndicator
          render={<Toolbar.Button />}
          zoom={`${zoom}%`}
          onZoomIn={() => setZoom((z) => Math.min(z + 25, 400))}
          onZoomOut={() => setZoom((z) => Math.max(z - 25, 25))}
          onZoomTo100={() => setZoom(100)}
          onZoomToFit={() => setZoom(75)}
        />
      </Toolbar.Root>
    )
  },
})

/**
 * Full toolbar composition matching FloatingBottomBar layout
 */
export const FullComposition = meta.story({
  render: function FullCompositionStory() {
    const [zoom, setZoom] = useState(100)
    const [tool, setTool] = useState<string[]>(['select'])
    const [darkMode, setDarkMode] = useState(false)

    return (
      <Toolbar.Root aria-label="Editor toolbar">
        <ToggleGroup.Root value={tool} onValueChange={setTool}>
          <Toolbar.Button
            render={
              <ToggleGroup.Item
                value="select"
                icon={<MousePointer />}
                aria-label="Select tool"
              />
            }
          />
          <Toolbar.Button
            render={
              <ToggleGroup.Item
                value="hand"
                icon={<Hand />}
                aria-label="Hand tool"
              />
            }
          />
        </ToggleGroup.Root>

        <Toolbar.Separator />

        <ZoomIndicator
          render={<Toolbar.Button />}
          zoom={`${zoom}%`}
          onZoomIn={() => setZoom((z) => Math.min(z + 25, 400))}
          onZoomOut={() => setZoom((z) => Math.max(z - 25, 25))}
          onZoomTo100={() => setZoom(100)}
          onZoomToFit={() => setZoom(75)}
        />

        <Toolbar.Separator />

        <Toolbar.Button
          render={
            <ToggleButton
              icon={<Sun />}
              activeIcon={<Moon />}
              pressed={darkMode}
              onPressedChange={setDarkMode}
              aria-label="Toggle dark mode"
            />
          }
        />
      </Toolbar.Root>
    )
  },
})
