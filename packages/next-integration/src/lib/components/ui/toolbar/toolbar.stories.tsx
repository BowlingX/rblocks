import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { AlignCenter } from '@untitledui/icons/AlignCenter';
import { AlignLeft } from '@untitledui/icons/AlignLeft';
import { AlignRight } from '@untitledui/icons/AlignRight';
import { Cursor04 } from '@untitledui/icons/Cursor04';
import { Hand } from '@untitledui/icons/Hand';
import { Moon02 } from '@untitledui/icons/Moon02';
import { Sun } from '@untitledui/icons/Sun';
import { useState } from 'react';
import { ToggleButton } from '../toggle-button';
import { ToggleGroup } from '../toggle-group';
import { ZoomIndicator } from '../zoom-indicator';
import { Toolbar } from './toolbar';

/**
 * An accessible toolbar with roving keyboard navigation.
 * Wraps @base-ui/react Toolbar with default styling.
 */
const meta: Meta<typeof Toolbar.Root> = {
  title: 'UI/Toolbar',
  component: Toolbar.Root,
  parameters: {
    layout: 'centered',
  },
};

export default meta;

type Story = StoryObj<typeof Toolbar.Root>;

/**
 * Basic toolbar with icon buttons
 */
export const Default: Story = {
  render: () => (
    <Toolbar.Root aria-label="Text formatting">
      <ToggleGroup defaultValue={['left']}>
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
      </ToggleGroup>
    </Toolbar.Root>
  ),
};

/**
 * Toolbar with groups separated by dividers
 */
export const WithGroups: Story = {
  render: () => (
    <Toolbar.Root aria-label="Editor toolbar">
      <ToggleGroup defaultValue={['pointer']}>
        <Toolbar.Button
          render={
            <ToggleGroup.Item
              value="pointer"
              icon={<Cursor04 />}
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
      </ToggleGroup>

      <Toolbar.Separator />

      <Toolbar.Button
        render={
          <ToggleButton
            icon={<Sun />}
            activeIcon={<Moon02 />}
            aria-label="Toggle dark mode"
          />
        }
      />
    </Toolbar.Root>
  ),
};

/**
 * Toolbar with ZoomIndicator menu integration
 */
export const WithZoomIndicator: Story = {
  render: function WithZoomIndicatorStory() {
    const [zoom, setZoom] = useState(100);

    return (
      <Toolbar.Root aria-label="Canvas toolbar">
        <ToggleGroup defaultValue={['pointer']}>
          <Toolbar.Button
            render={
              <ToggleGroup.Item
                value="pointer"
                icon={<Cursor04 />}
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
        </ToggleGroup>

        <Toolbar.Separator />

        <ZoomIndicator
          render={<Toolbar.Button />}
          zoom={zoom}
          onZoomIn={() => setZoom((z) => Math.min(z + 25, 400))}
          onZoomOut={() => setZoom((z) => Math.max(z - 25, 25))}
          onZoomTo100={() => setZoom(100)}
          onZoomToFit={() => setZoom(75)}
        />
      </Toolbar.Root>
    );
  },
};

/**
 * Full toolbar composition matching FloatingBottomBar layout
 */
export const FullComposition: Story = {
  render: function FullCompositionStory() {
    const [zoom, setZoom] = useState(100);
    const [tool, setTool] = useState<string[]>(['select']);
    const [darkMode, setDarkMode] = useState(false);

    return (
      <Toolbar.Root aria-label="Editor toolbar">
        <ToggleGroup value={tool} onValueChange={setTool}>
          <Toolbar.Button
            render={
              <ToggleGroup.Item
                value="select"
                icon={<Cursor04 />}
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
        </ToggleGroup>

        <Toolbar.Separator />

        <ZoomIndicator
          render={<Toolbar.Button />}
          zoom={zoom}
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
              activeIcon={<Moon02 />}
              pressed={darkMode}
              onPressedChange={setDarkMode}
              aria-label="Toggle dark mode"
            />
          }
        />
      </Toolbar.Root>
    );
  },
};
