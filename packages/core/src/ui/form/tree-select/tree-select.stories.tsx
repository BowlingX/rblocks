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

/** Clicks the field named `name`, which opens its dropdown. */
async function openPicker(canvasElement: HTMLElement, name: RegExp) {
  const canvas = within(canvasElement)
  await userEvent.click(await canvas.findByRole('button', { name }))
  return { canvas, body: within(document.body) }
}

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
    // Clicking the (unfocused) field opens the popover and keeps it open.
    const { canvas, body } = await openPicker(canvasElement, /pick a page/iu)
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
 * Wrapped in `Field` for label, helper text and error display. The label
 * associates automatically, and the error tooltip opens while the field (or
 * its popup) has focus.
 */
export const InField = meta.story({
  render: function Render() {
    const [value, setValue] = useState<string | null>(null)
    return (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '1rem',
          width: 360,
        }}
      >
        <Field
          label="Landing page"
          helperText="The page shown at the site root"
          labelPosition="top"
          error={value === null ? 'Please choose a page' : null}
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
        </Field>
        <input aria-label="Next field" />
      </div>
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const body = within(document.body)
    const errorIcon = () =>
      canvas.getByRole('button', { name: 'Error message' })

    // Clicking the field's label opens the popover (label → trigger).
    await userEvent.click(canvas.getByText('Landing page'))
    await waitFor(() => {
      expect(body.getByRole('tree')).toBeInTheDocument()
    })
    await userEvent.keyboard('{Escape}')
    await waitFor(() => {
      expect(body.queryByRole('tree')).toBeNull()
    })

    // Focusing the trigger opens the error tooltip, like every other control.
    const trigger = canvas.getByRole('button', { name: /landing page/iu })
    trigger.focus()
    await waitFor(() => {
      expect(errorIcon()).toHaveAttribute('data-popup-open')
    })

    // Focus moving into the popup keeps the field focused.
    await userEvent.keyboard('{ArrowDown}')
    await waitFor(() => {
      expect(
        body.getByRole('combobox', { name: /search tree/iu }),
      ).toHaveFocus()
    })
    expect(errorIcon()).toHaveAttribute('data-popup-open')

    // Tabbing out of the popup blurs the field and closes the tooltip.
    await userEvent.tab()
    await userEvent.tab()
    await waitFor(() => {
      expect(
        canvas.getByRole('textbox', { name: /next field/iu }),
      ).toHaveFocus()
      expect(errorIcon()).not.toHaveAttribute('data-popup-open')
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
    const { canvas, body } = await openPicker(canvasElement, /pick pages/iu)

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

/** Chips work like the combobox: one tab stop, ← walks into the chips, Backspace removes one. */
export const MultiChipKeyboard = meta.story({
  render: function Render() {
    const [value, setValue] = useState<string[]>(['about', 'settings'])
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <TreeSelect
          multiple
          clearable
          dataSource={dataSource}
          getNodeLabel={getNodeLabel}
          placeholder="Pick pages…"
          value={value}
          onValueChange={setValue}
        />
        <input aria-label="Next field" />
      </div>
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const trigger = canvas.getByRole('button', { name: /pick pages/iu })
    const chip = (label: string) => canvas.getByText(label).parentElement

    trigger.focus()
    await userEvent.tab()
    await expect(
      canvas.getByRole('textbox', { name: 'Next field' }),
    ).toHaveFocus()

    trigger.focus()
    await userEvent.keyboard('{ArrowLeft}')
    await expect(chip('Settings')).toHaveFocus()
    await userEvent.keyboard('{ArrowLeft}')
    await expect(chip('About')).toHaveFocus()
    await userEvent.keyboard('{ArrowLeft}')
    await expect(trigger).toHaveFocus()

    await userEvent.keyboard('{ArrowLeft}{Backspace}')
    await expect(canvas.queryByText('Settings')).toBeNull()
    await expect(chip('About')).toHaveFocus()

    await userEvent.keyboard('{ArrowRight}{Backspace}')
    await expect(canvas.queryByText('About')).toBeNull()
    await expect(trigger).toHaveFocus()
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
 * Read-only: the value is locked, but the popup still opens so the tree can
 * be browsed. Picking a row does nothing and keeps the popup open.
 */
export const Readonly = meta.story({
  render: () => (
    <div style={{ width: 320 }}>
      <TreeSelect
        readOnly
        dataSource={dataSource}
        getNodeLabel={getNodeLabel}
        getNodeIcon={getNodeIcon}
        defaultExpandedIds={defaultExpandedIds}
        placeholder="Pick a page…"
        defaultValue="home"
      />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const body = within(document.body)

    const trigger = await canvas.findByRole('button', { name: /pick a page/iu })
    await userEvent.click(trigger)
    await body.findByRole('tree')

    const about = await body.findByRole('treeitem', { name: /about/iu })
    await userEvent.click(about)
    expect(body.getByRole('tree')).toBeInTheDocument()
    expect(about).toHaveAttribute('aria-selected', 'false')
    expect(trigger).toHaveTextContent('Home')

    const assets = body.getByRole('treeitem', { name: /assets/iu })
    await userEvent.click(assets)
    await waitFor(() => {
      expect(assets).toHaveAttribute('aria-expanded', 'false')
    })

    await userEvent.keyboard('{Escape}')
    await waitFor(() => {
      expect(body.queryByRole('tree')).toBeNull()
      expect(trigger).toHaveFocus()
    })
  },
})

/**
 * Read-only multi-select: chips lose their remove button, the clear button is
 * hidden, and the checkboxes in the popup are `aria-readonly`.
 */
export const ReadonlyMulti = meta.story({
  render: () => (
    <div style={{ width: 360 }}>
      <TreeSelect
        multiple
        readOnly
        clearable
        dataSource={dataSource}
        getNodeLabel={getNodeLabel}
        getNodeIcon={getNodeIcon}
        defaultExpandedIds={defaultExpandedIds}
        placeholder="Pick pages…"
        defaultValue={['home']}
      />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const body = within(document.body)

    expect(canvas.queryByRole('button', { name: /remove/iu })).toBeNull()
    expect(canvas.queryByRole('button', { name: /clear/iu })).toBeNull()

    await userEvent.click(canvas.getByRole('button', { name: /pick pages/iu }))
    const about = await body.findByRole('checkbox', { name: 'About' })
    expect(about).toHaveAttribute('aria-readonly', 'true')
    await userEvent.click(about)
    expect(about).not.toBeChecked()
    expect(body.getByRole('checkbox', { name: 'Home' })).toBeChecked()

    await userEvent.click(body.getByRole('treeitem', { name: /about/iu }))
    await userEvent.keyboard('{Enter}')
    expect(about).not.toBeChecked()
  },
})

const STATUS: Record<string, string> = {
  home: 'Published',
  about: 'Changed',
  'post-1': 'Draft',
}

const getNodeDescription = (node: StaticDataSourceNode) =>
  STATUS[node.id] ?? 'Published'

/** `getNodeDescription` adds a second line under each label; `getSelectedLabel` shows picks as paths. */
export const WithDescriptions = meta.story({
  render: function Render() {
    const [value, setValue] = useState<string[]>(['post-2'])
    return (
      <div style={{ width: 360 }}>
        <TreeSelect
          multiple
          selectionMode="independent"
          dataSource={dataSource}
          getNodeLabel={getNodeLabel}
          getNodeIcon={getNodeIcon}
          getNodeDescription={getNodeDescription}
          getSelectedLabel={(node) =>
            node.parentId
              ? `${dataSource.getNode(node.parentId)?.label} / ${node.label}`
              : node.label
          }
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
    await expect(canvas.getByText('Blog / Second post')).toBeInTheDocument()
    await userEvent.click(canvas.getByRole('button', { name: 'Pick pages…' }))
    const row = await body.findByRole('treeitem', { name: /Second post/u })
    await expect(within(row).getByText('Published')).toBeInTheDocument()
    await expect(
      within(body.getByRole('treeitem', { name: /First post/u })).getByText(
        'Draft',
      ),
    ).toBeInTheDocument()
  },
})

/** `isNodeDisabled` keeps a row's checkbox but disables it. */
export const FullList = meta.story({
  render: function Render() {
    const [value, setValue] = useState<string[]>(['home', 'about'])
    return (
      <div style={{ width: 360 }}>
        <TreeSelect
          multiple
          selectionMode="independent"
          dataSource={dataSource}
          getNodeLabel={getNodeLabel}
          isNodeDisabled={(node) =>
            value.length >= 2 && !value.includes(node.id)
          }
          defaultExpandedIds={defaultExpandedIds}
          placeholder="Pick two pages…"
          value={value}
          onValueChange={setValue}
        />
      </div>
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const body = within(document.body)
    await userEvent.click(
      canvas.getByRole('button', { name: 'Pick two pages…' }),
    )
    await expect(
      await body.findByRole('checkbox', { name: 'Settings' }),
    ).toHaveAttribute('data-disabled')
    await userEvent.click(body.getByRole('checkbox', { name: 'Home' }))
    await waitFor(() =>
      expect(
        body.getByRole('checkbox', { name: 'Settings' }),
      ).not.toHaveAttribute('data-disabled'),
    )
  },
})

/** The dropdown is as tall as its rows, and keeps that height while a search finds less. */
export const FitsItsRows = meta.story({
  render: () => (
    <div style={{ width: 320 }}>
      <Field label="Page">
        <TreeSelect
          dataSource={dataSource}
          getNodeLabel={getNodeLabel}
          placeholder=""
        />
      </Field>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const { body } = await openPicker(canvasElement, /page/iu)
    const popup = await body.findByRole('dialog')
    await expect(popup).toHaveAccessibleName()
    const tree = within(popup).getByRole('tree')
    await within(popup).findByRole('treeitem', { name: 'Settings' })
    await waitFor(() =>
      expect(popup.style.getPropertyValue('--kept-height')).not.toBe(''),
    )
    const height = popup.offsetHeight
    await expect(height).toBeLessThan(200)
    await expect(tree.scrollHeight).toBe(tree.clientHeight)

    await userEvent.type(within(popup).getByRole('combobox'), 'nothing')
    await within(popup).findByText('No matching items')
    await expect(popup.offsetHeight).toBe(height)
  },
})
