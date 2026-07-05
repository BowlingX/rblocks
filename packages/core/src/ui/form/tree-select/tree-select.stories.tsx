import { useState } from 'react'

import { File, Folder } from 'lucide-react'
import { expect, userEvent, waitFor, within } from 'storybook/test'

import preview from '#.storybook/preview'
import { Field } from '#ui/form/field'
import {
  type StaticDataSourceNode,
  createStaticDataSource,
} from '#ui/tree/adapters'

import { TreeSelect } from './tree-select.js'

const dataSource = createStaticDataSource([
  {
    id: 'pages',
    label: 'Pages',
    children: [
      { id: 'home', label: 'Home' },
      { id: 'about', label: 'About' },
      {
        id: 'blog',
        label: 'Blog',
        children: [
          { id: 'post-1', label: 'First post' },
          { id: 'post-2', label: 'Second post' },
        ],
      },
    ],
  },
  {
    id: 'assets',
    label: 'Assets',
    children: [
      { id: 'logo', label: 'Logo' },
      { id: 'hero', label: 'Hero image' },
    ],
  },
  { id: 'settings', label: 'Settings' },
])

const getNodeLabel = (node: StaticDataSourceNode) => node.label
const getNodeIcon = (node: StaticDataSourceNode) =>
  node.hasChildren ? <Folder /> : <File />

const defaultExpandedIds = ['pages', 'blog', 'assets']

/**
 * A dropdown for picking node(s) from a tree, with built-in search.
 */
const meta = preview.meta({
  title: 'UI/Form/TreeSelect',
  component: TreeSelect,
  parameters: {
    a11y: { test: 'error' },
  },
})

/**
 * Single-select: picking a node returns its id and closes the popover.
 */
export const Single = meta.story({
  render: function Render() {
    const [value, setValue] = useState<string | null>('home')
    return (
      <div style={{ width: 320 }}>
        <TreeSelect
          dataSource={dataSource}
          getNodeLabel={getNodeLabel}
          getNodeIcon={getNodeIcon}
          defaultExpandedIds={defaultExpandedIds}
          placeholder="Pick a page…"
          clearable
          value={value}
          onValueChange={setValue}
        />
      </div>
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const body = within(document.body)

    // Clicking the (unfocused) field opens the popover and keeps it open.
    await userEvent.click(
      await canvas.findByRole('button', { name: /pick a page/iu }),
    )
    await waitFor(() => {
      expect(body.getByRole('tree')).toBeInTheDocument()
    })

    // The popup search autofocuses so the user can type immediately.
    await waitFor(() => {
      expect(
        body.getByRole('combobox', { name: /search tree/iu }),
      ).toHaveFocus()
    })

    // Tabbing to the tree focuses an item without needing ArrowDown — the
    // current selection ("Home") if any, otherwise the first node.
    await userEvent.tab()
    await waitFor(() => {
      expect(body.getByRole('tree')).toHaveFocus()
    })
    expect(
      body.getByRole('treeitem', { name: /Home/u }).dataset['focused'],
    ).toBe('true')

    // Picking a node closes the popup and returns focus to the field.
    await userEvent.click(
      await body.findByRole('treeitem', { name: /about/iu }),
    )
    await waitFor(() => {
      expect(body.queryByRole('tree')).toBeNull()
    })
    await waitFor(() => {
      expect(
        canvas.getByRole('button', { name: /pick a page/iu }),
      ).toHaveFocus()
    })
  },
})

/**
 * Opening with ArrowDown must preserve the popover's focus order
 */
export const KeyboardOpenTabOut = meta.story({
  render: function Render() {
    const [value, setValue] = useState<string | null>('home')
    return (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '1rem',
          width: 320,
        }}
      >
        <TreeSelect
          dataSource={dataSource}
          getNodeLabel={getNodeLabel}
          getNodeIcon={getNodeIcon}
          defaultExpandedIds={defaultExpandedIds}
          placeholder="Pick a page…"
          value={value}
          onValueChange={setValue}
        />
        <input aria-label="Next field" />
      </div>
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const body = within(document.body)

    // Focus the field trigger, then open via ArrowDown (keyboard path).
    const trigger = await canvas.findByRole('button', { name: /pick a page/iu })
    trigger.focus()
    await waitFor(() => {
      expect(trigger).toHaveFocus()
    })
    await userEvent.keyboard('{ArrowDown}')

    // The popup opens and its search input autofocuses.
    await waitFor(() => {
      expect(
        body.getByRole('combobox', { name: /search tree/iu }),
      ).toHaveFocus()
    })

    // Tab search → tree → out of the popup. Focus must land on the next form
    // field, not escape to the body (the bug when the active trigger is unset).
    await userEvent.tab()
    await waitFor(() => {
      expect(body.getByRole('tree')).toHaveFocus()
    })
    await userEvent.tab()
    await waitFor(() => {
      expect(
        canvas.getByRole('textbox', { name: /next field/iu }),
      ).toHaveFocus()
    })
  },
})

/**
 * Multi-select: checkboxes cascade parent → children, and the value is a
 * compact, top-most id list (a fully-checked parent collapses its subtree).
 */
export const Multi = meta.story({
  render: function Render() {
    const [value, setValue] = useState<string[]>(['about'])
    return (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '1rem',
          width: 360,
        }}
      >
        <TreeSelect
          multiple
          dataSource={dataSource}
          getNodeLabel={getNodeLabel}
          getNodeIcon={getNodeIcon}
          defaultExpandedIds={defaultExpandedIds}
          placeholder="Pick pages…"
          clearable
          value={value}
          onValueChange={setValue}
        />
        <p
          style={{
            fontSize: '0.75rem',
            color: 'var(--blocks-muted-foreground)',
          }}
        >
          Value: {value.length > 0 ? value.join(', ') : '∅'}
        </p>
      </div>
    )
  },
})

/**
 * Wrapped in `Field` for label, helper text and error display. Pass matching
 * `controlId`/`id` so the label associates with (and opens) the field.
 */
export const InField = meta.story({
  render: function Render() {
    const [value, setValue] = useState<string | null>(null)
    return (
      <div style={{ width: 360 }}>
        <Field
          label="Landing page"
          controlId="landing-page"
          helperText="The page shown at the site root"
          labelPosition="top"
          error={value === null ? 'Please choose a page' : null}
        >
          <TreeSelect
            id="landing-page"
            dataSource={dataSource}
            getNodeLabel={getNodeLabel}
            getNodeIcon={getNodeIcon}
            defaultExpandedIds={defaultExpandedIds}
            placeholder="Pick a page…"
            value={value}
            onValueChange={setValue}
          />
        </Field>
      </div>
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const body = within(document.body)

    // Clicking the field's label opens the popover (label → trigger).
    await userEvent.click(canvas.getByText('Landing page'))
    await waitFor(() => {
      expect(body.getByRole('tree')).toBeInTheDocument()
    })
  },
})

/**
 * Uncontrolled multi-select seeded via `defaultValue`.
 */
export const Uncontrolled = meta.story({
  render: () => (
    <div style={{ width: 360 }}>
      <TreeSelect
        multiple
        dataSource={dataSource}
        getNodeLabel={getNodeLabel}
        getNodeIcon={getNodeIcon}
        defaultExpandedIds={defaultExpandedIds}
        placeholder="Pick pages…"
        clearable
        defaultValue={['assets']}
      />
    </div>
  ),
})

/**
 * Multi-select flow: open the popover, tick a row's checkbox (which cascades to
 * the whole subtree → a compact "Pages" chip), then remove the chip.
 */
export const MultiSelection = meta.story({
  render: function Render() {
    const [value, setValue] = useState<string[]>([])
    return (
      <div style={{ width: 360 }}>
        <TreeSelect
          multiple
          dataSource={dataSource}
          getNodeLabel={getNodeLabel}
          getNodeIcon={getNodeIcon}
          defaultExpandedIds={defaultExpandedIds}
          placeholder="Pick pages…"
          value={value}
          onValueChange={setValue}
        />
      </div>
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const body = within(document.body)

    // Open via the field trigger button.
    await userEvent.click(
      await canvas.findByRole('button', { name: /pick pages/iu }),
    )

    // Tick a row's checkbox in the (portaled) popup → a compact chip appears.
    const pagesCheckbox = await body.findByRole('checkbox', { name: 'Pages' })
    await userEvent.click(pagesCheckbox)
    await waitFor(() => {
      expect(canvas.getByText('Pages')).toBeInTheDocument()
    })

    // The cascade must re-render every descendant row's checkbox immediately,
    // with no further interaction (regression guard for stale derived state).
    await waitFor(() => {
      expect(body.getByRole('checkbox', { name: 'Home' })).toBeChecked()
      expect(body.getByRole('checkbox', { name: 'First post' })).toBeChecked()
    })

    // Removing the chip unchecks the subtree.
    await userEvent.click(canvas.getByRole('button', { name: /remove/iu }))
    await waitFor(() => {
      expect(canvas.queryByText('Pages')).toBeNull()
    })
  },
})

/**
 * Multi-select squeezed into a narrow column (like the editor inspector): the
 * trailing buttons must stay inside the field bounds, and the whole field
 * surface — not just the space next to the chips — opens the popover.
 */
export const MultiNarrow = meta.story({
  render: function Render() {
    const [value, setValue] = useState<string[]>(['home'])
    return (
      <div style={{ width: 150 }}>
        <TreeSelect
          multiple
          dataSource={dataSource}
          getNodeLabel={getNodeLabel}
          getNodeIcon={getNodeIcon}
          defaultExpandedIds={defaultExpandedIds}
          placeholder="Pick pages…"
          clearable
          value={value}
          onValueChange={setValue}
        />
      </div>
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const body = within(document.body)

    const chevron = canvas.getByRole('button', { name: /show options/iu })
    const field = chevron.parentElement!
    const fieldRect = field.getBoundingClientRect()
    const chevronRect = chevron.getBoundingClientRect()
    expect(chevronRect.right).toBeLessThanOrEqual(fieldRect.right + 0.5)
    expect(chevronRect.bottom).toBeLessThanOrEqual(fieldRect.bottom + 0.5)

    const clear = canvas.getByRole('button', { name: /clear/iu })
    const clearRect = clear.getBoundingClientRect()
    expect(clearRect.right).toBeLessThanOrEqual(fieldRect.right + 0.5)
    expect(clearRect.bottom).toBeLessThanOrEqual(fieldRect.bottom + 0.5)

    // The overlay trigger spans the entire field.
    const trigger = canvas.getByRole('button', { name: /pick pages/iu })
    const triggerRect = trigger.getBoundingClientRect()
    expect(triggerRect.width).toBeGreaterThanOrEqual(fieldRect.width - 2)
    expect(triggerRect.height).toBeGreaterThanOrEqual(fieldRect.height - 2)

    await userEvent.click(trigger)
    await waitFor(() => {
      expect(body.getByRole('tree')).toBeInTheDocument()
    })
  },
})

const isPageSelectable = (node: StaticDataSourceNode) =>
  node.id !== 'pages' && node.id !== 'assets'

/**
 * Independent multi-select: each node toggles on its own (no cascade, no
 * compact collapsing), `isNodeSelectable` hides the checkbox on folder rows,
 * and ids missing from the tree render as removable chips via
 * `getMissingNodeLabel`.
 */
export const MultiIndependent = meta.story({
  render: function Render() {
    const [value, setValue] = useState<string[]>(['missing-1'])
    return (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '1rem',
          width: 360,
        }}
      >
        <TreeSelect
          multiple
          selectionMode="independent"
          dataSource={dataSource}
          getNodeLabel={getNodeLabel}
          getNodeIcon={getNodeIcon}
          isNodeSelectable={isPageSelectable}
          getMissingNodeLabel={() => 'Deleted page (missing)'}
          defaultExpandedIds={defaultExpandedIds}
          placeholder="Pick pages…"
          value={value}
          onValueChange={setValue}
        />
        <p
          style={{
            fontSize: '0.75rem',
            color: 'var(--blocks-muted-foreground)',
          }}
        >
          Value: {value.length > 0 ? value.join(', ') : '∅'}
        </p>
      </div>
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const body = within(document.body)

    // A selected id that no longer resolves renders as a labelled chip.
    expect(canvas.getByText('Deleted page (missing)')).toBeInTheDocument()

    await userEvent.click(
      await canvas.findByRole('button', { name: /pick pages/iu }),
    )
    await waitFor(() => {
      expect(body.getByRole('tree')).toBeInTheDocument()
    })

    // Folder rows are not selectable, so they render no checkbox.
    expect(body.queryByRole('checkbox', { name: 'Pages' })).toBeNull()

    // Checking a parent page affects neither its children nor its ancestors.
    await userEvent.click(await body.findByRole('checkbox', { name: 'Blog' }))
    await waitFor(() => {
      expect(body.getByRole('checkbox', { name: 'Blog' })).toBeChecked()
    })
    expect(body.getByRole('checkbox', { name: 'First post' })).not.toBeChecked()

    await userEvent.click(body.getByRole('checkbox', { name: 'First post' }))
    await waitFor(() => {
      expect(
        canvas.getByText('Value: missing-1, blog, post-1'),
      ).toBeInTheDocument()
    })

    // The missing id is individually removable.
    await userEvent.click(
      canvas.getByRole('button', { name: /remove deleted page/iu }),
    )
    await waitFor(() => {
      expect(canvas.getByText('Value: blog, post-1')).toBeInTheDocument()
    })
  },
})

/**
 * Disabled trigger.
 */
export const Disabled = meta.story({
  render: () => (
    <div style={{ width: 320 }}>
      <TreeSelect
        disabled
        dataSource={dataSource}
        getNodeLabel={getNodeLabel}
        getNodeIcon={getNodeIcon}
        placeholder="Pick a page…"
        defaultValue="home"
      />
    </div>
  ),
})

/**
 * Read-only trigger: shows the value but can't be opened or changed.
 */
export const Readonly = meta.story({
  render: () => (
    <div style={{ width: 320 }}>
      <TreeSelect
        readOnly
        dataSource={dataSource}
        getNodeLabel={getNodeLabel}
        getNodeIcon={getNodeIcon}
        placeholder="Pick a page…"
        defaultValue="home"
      />
    </div>
  ),
})
