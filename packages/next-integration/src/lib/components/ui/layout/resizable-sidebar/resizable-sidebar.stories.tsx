import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { useState } from 'react';
import Button from '../../button';
import Collapsible from '../../collapsible';
import Field from '../../form/field';
import Switch from '../../form/switch';
import { Tabs } from '../tabs';
import ResizableSidebar from './resizable-sidebar';

/**
 * ResizableSidebar component for floating panels with resize handles.
 */
const meta: Meta<typeof ResizableSidebar> = {
  title: 'UI/Layout/ResizableSidebar',
  component: ResizableSidebar,
  parameters: {
    layout: 'fullscreen',
  },
};

export default meta;

type Story = StoryObj<typeof ResizableSidebar>;

/**
 * Left sidebar (default position)
 */
export const Left: Story = {
  args: {
    position: 'left',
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
};

/**
 * Right sidebar
 */
export const Right: Story = {
  args: {
    position: 'right',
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
};

/**
 * Sidebar with multiple nested collapsible panels
 */
export const WithNestedPanels: Story = {
  args: {
    position: 'right',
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
};

/**
 * Sidebar with tabs
 */
export const WithTabs: Story = {
  args: {
    position: 'left',
    children: (
      <Tabs
        tabs={[
          {
            value: 'layers',
            label: 'Layers',
            content: (
              <Collapsible title="Layer 1" defaultOpen>
                <Switch label="Visible" defaultChecked />
              </Collapsible>
            ),
          },
          {
            value: 'components',
            label: 'Components',
            content: (
              <Collapsible title="Buttons" defaultOpen>
                <Switch label="Primary" />
              </Collapsible>
            ),
          },
        ]}
      />
    ),
  },
  decorators: [
    (Story) => (
      <div style={{ height: '100vh', paddingTop: '3rem' }}>
        <Story />
      </div>
    ),
  ],
};

/**
 * Controlled width example
 */
export const Controlled: Story = {
  render: () => {
    const [width, setWidth] = useState(300);
    const [open, setOpen] = useState(true);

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
          header="Controlled"
        >
          <Collapsible title="Settings" defaultOpen>
            <Field label="Option" />
          </Collapsible>
        </ResizableSidebar>
      </div>
    );
  },
};

/**
 * Both sidebars open
 */
export const BothSides: Story = {
  render: () => (
    <div style={{ height: '100vh', paddingTop: '3rem' }}>
      <ResizableSidebar position="left" header="Left">
        <Collapsible title="Layers" defaultOpen>
          <Switch label="Layer 1" defaultChecked />
          <Switch label="Layer 2" defaultChecked />
        </Collapsible>
      </ResizableSidebar>
      <ResizableSidebar position="right" header="Right">
        <Collapsible title="Properties" defaultOpen>
          <Field label="Name" />
        </Collapsible>
      </ResizableSidebar>
    </div>
  ),
};
