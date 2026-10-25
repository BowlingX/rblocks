import { useState } from 'react'

import { expect, userEvent, waitFor, within } from 'storybook/test'

import preview from '#.storybook/preview'
import { Button } from '#ui/button'
import { Collapsible } from '#ui/collapsible'
import { Field } from '#ui/form/field'
import { Switch } from '#ui/form/switch'
import { Tabs } from '#ui/layout/tabs'

import { ResizableSidebar } from './resizable-sidebar.js'

/**
 * ResizableSidebar component for floating panels with resize handles.
 */
const meta = preview.meta({
  title: 'UI/Layout/ResizableSidebar',
  component: ResizableSidebar,
  parameters: {
    layout: 'fullscreen',
  },
})

/**
 * Left sidebar (default position)
 */
export const Left = meta.story({
  args: {
    position: 'left',
    title: 'Layers',
    header: 'Layers',
    children: (
      <Collapsible title="Layer 1" defaultOpen>
        <Switch label="Visible" defaultChecked />
        <Switch label="Locked" />
      </Collapsible>
    ),
  },
  decorators: [
    (Story) => (
      <div style={{ height: '100vh', paddingTop: '3rem' }}>
        <Story />
      </div>
    ),
  ],
})

/**
 * Arrow keys resize the sidebar via the focused handle.
 */
export const KeyboardResize = meta.story({
  args: {
    position: 'left',
    title: 'Layers',
    header: 'Layers',
    children: (
      <Collapsible title="Layer 1" defaultOpen>
        <Switch label="Visible" defaultChecked />
      </Collapsible>
    ),
  },
  decorators: [
    (Story) => (
      <div style={{ height: '100vh', paddingTop: '3rem' }}>
        <Story />
      </div>
    ),
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const handle = canvas.getByRole('slider', { name: 'Resize left sidebar' })
    expect(handle).toHaveAttribute('aria-valuenow', '280')

    handle.focus()
    await userEvent.keyboard('{ArrowRight}')
    await waitFor(() => {
      expect(handle).toHaveAttribute('aria-valuenow', '290')
    })

    await userEvent.keyboard('{ArrowLeft}')
    await waitFor(() => {
      expect(handle).toHaveAttribute('aria-valuenow', '280')
    })
  },
})

/**
 * A collapsed sidebar keeps its content mounted but out of reach; the handle still expands it.
 */
export const CollapsedIsInert = meta.story({
  args: {
    position: 'left',
    title: 'Layers',
    header: 'Layers',
    collapsed: true,
    children: <Switch label="Visible" />,
  },
  decorators: [
    (Story) => (
      <div style={{ height: '100vh', paddingTop: '3rem' }}>
        <Story />
      </div>
    ),
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(canvasElement.querySelector('aside')).toHaveAttribute('inert')

    const handle = canvas.getByRole('slider', { name: 'Resize left sidebar' })
    expect(handle.closest('[inert]')).toBeNull()
  },
})

/**
 * Right sidebar
 */
export const Right = meta.story({
  args: {
    position: 'right',
    title: 'Properties',
    header: 'Properties',
    children: (
      <Collapsible title="Transform" defaultOpen>
        <Field label="X" />
        <Field label="Y" />
      </Collapsible>
    ),
  },
  decorators: [
    (Story) => (
      <div style={{ height: '100vh', paddingTop: '3rem' }}>
        <Story />
      </div>
    ),
  ],
})

/**
 * Sidebar with multiple nested collapsible panels
 */
export const WithNestedPanels = meta.story({
  args: {
    position: 'right',
    title: 'Properties',
    header: 'Properties',
    children: (
      <>
        <Collapsible title="Transform" defaultOpen>
          <Field label="X" />
          <Field label="Y" />
          <Field label="Width" />
          <Field label="Height" />
        </Collapsible>
        <Collapsible title="Appearance" defaultOpen>
          <Field label="Opacity" />
          <Field label="Blend Mode" />
        </Collapsible>
        <Collapsible title="Effects">
          <Switch label="Shadow" />
          <Switch label="Blur" />
        </Collapsible>
      </>
    ),
  },
  decorators: [
    (Story) => (
      <div style={{ height: '100vh', paddingTop: '3rem' }}>
        <Story />
      </div>
    ),
  ],
})

/**
 * Sidebar with tabs
 */
export const WithTabs = meta.story({
  args: {
    position: 'left',
    title: 'Sidebar with tabs',
    children: (
      <Tabs.Root>
        <Tabs.Item value="layers" label="Layers">
          <Collapsible title="Layer 1" defaultOpen>
            <Switch label="Visible" defaultChecked />
          </Collapsible>
        </Tabs.Item>
        <Tabs.Item value="components" label="Components">
          <Collapsible title="Buttons" defaultOpen>
            <Switch label="Primary" />
          </Collapsible>
        </Tabs.Item>
      </Tabs.Root>
    ),
  },
  decorators: [
    (Story) => (
      <div style={{ height: '100vh', paddingTop: '3rem' }}>
        <Story />
      </div>
    ),
  ],
})

/**
 * Controlled width example
 */
export const Controlled = meta.story({
  render: function Render() {
    const [width, setWidth] = useState(300)
    const [open, setOpen] = useState(true)

    return (
      <div style={{ height: '100vh', paddingTop: '3rem' }}>
        <div
          style={{
            position: 'fixed',
            top: '0.5rem',
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 500,
            display: 'flex',
            gap: '0.5rem',
            alignItems: 'center',
            padding: '0.5rem',
            background: 'white',
            borderRadius: '0.25rem',
            border: '1px solid #e5e5e5',
          }}
        >
          <span>Width: {width}px</span>
          <Button size="sm" onClick={() => setOpen(!open)}>
            {open ? 'Close' : 'Open'}
          </Button>
          <Button size="sm" onClick={() => setWidth(200)}>
            Min
          </Button>
          <Button size="sm" onClick={() => setWidth(300)}>
            Med
          </Button>
          <Button size="sm" onClick={() => setWidth(400)}>
            Max
          </Button>
        </div>
        <ResizableSidebar
          position="left"
          open={open}
          width={width}
          onWidthChange={setWidth}
          title="Controlled"
          header="Controlled"
        >
          <Collapsible title="Settings" defaultOpen>
            <Field label="Option" />
          </Collapsible>
        </ResizableSidebar>
      </div>
    )
  },
})

/**
 * Both sidebars open
 */
export const BothSides = meta.story({
  render: () => (
    <div style={{ height: '100vh', paddingTop: '3rem' }}>
      <ResizableSidebar title="Left" position="left" header="Left">
        <Collapsible title="Layers" defaultOpen>
          <Switch label="Layer 1" defaultChecked />
          <Switch label="Layer 2" defaultChecked />
        </Collapsible>
      </ResizableSidebar>
      <ResizableSidebar title="Right" position="right" header="Right">
        <Collapsible title="Properties" defaultOpen>
          <Field label="Name" />
        </Collapsible>
      </ResizableSidebar>
    </div>
  ),
})
