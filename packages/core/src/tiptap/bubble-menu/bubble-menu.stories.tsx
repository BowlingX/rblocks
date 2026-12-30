'use client'

import { useEffect } from 'react'

import type { Editor } from '@tiptap/core'

import { EditorContent } from '@tiptap/react'
import { expect, userEvent, waitFor, within } from 'storybook/test'

import type {
  RichTextAssetsMeta,
  RichTextFieldMeta,
  SingleBlockConfig,
} from '#schema'

import preview from '#.storybook/preview'
// Warm up lazy chunks
import '#tiptap/toolbar/link-popover-form.jsx'
import {
  ASSET_ID,
  withGoneAsset,
  withLibraryRecord,
} from '#cms/assets/image-edit/__fixtures__/image-edit-story-fixtures.jsx'
import { selectEditorLine } from '#tiptap/__fixtures__/select-editor-line.js'
import { useTestEditor } from '#tiptap/__fixtures__/use-test-editor.js'
import { usePortalContainer } from '#ui/theme'

import { RichtextBubbleMenu } from './richtext-bubble-menu.js'

interface HarnessProps {
  initialHtml?: string
  singleBlock?: SingleBlockConfig | null
  features?: RichTextFieldMeta['features']
  assets?: RichTextAssetsMeta | null
  /** Hands the editor instance to the play function for direct commands. */
  onEditor?: (editor: Editor | null) => void
}

function Harness({
  initialHtml,
  singleBlock = null,
  features,
  assets = null,
  onEditor,
}: HarnessProps) {
  const editor = useTestEditor({ initialHtml, singleBlock, features, assets })
  const portalContainer = usePortalContainer()

  useEffect(() => {
    onEditor?.(editor)
  }, [editor, onEditor])
  return (
    <div style={{ padding: 16 }}>
      <EditorContent editor={editor} />
      <RichtextBubbleMenu
        editor={editor}
        singleBlock={singleBlock}
        features={features}
        assets={assets}
        appendTo={portalContainer}
        pluginKey="story-bubble"
      />
    </div>
  )
}

const meta = preview.meta({
  title: 'TipTap/RichtextBubbleMenu',
  component: Harness,
})
const inMenu = () => within(document.body)

/**
 * Retries the click until `done` reports success: the bubble menu re-renders
 * on every selection change, so a click can hit a node that's already detached.
 * An expanded popover trigger is left alone, as clicking it again closes it.
 */
async function clickMenuButtonUntil(
  user: ReturnType<typeof userEvent.setup>,
  name: RegExp,
  done: () => boolean,
  timeout?: number,
) {
  await waitFor(
    async () => {
      if (!done()) {
        const button = inMenu().queryByRole('button', { name })
        if (button && button.getAttribute('aria-expanded') !== 'true') {
          await user.click(button)
        }
      }
      expect(done()).toBe(true)
    },
    timeout === undefined ? undefined : { timeout },
  )
}

async function expectMenuButton(name: RegExp) {
  await expect(await inMenu().findByRole('button', { name })).toBeVisible()
}

async function expectMenuCombobox(name: RegExp) {
  await expect(await inMenu().findByRole('combobox', { name })).toBeVisible()
}

function expectMenuButtonsDisabled(...names: RegExp[]) {
  for (const name of names) {
    expect(inMenu().getByRole('button', { name })).toBeDisabled()
  }
}

function expectNoMenuButton(name: RegExp) {
  expect(inMenu().queryByRole('button', { name })).toBeNull()
}

function expectNoMenuCombobox(name: RegExp) {
  expect(inMenu().queryByRole('combobox', { name })).toBeNull()
}

/** The `BubbleMenu` element: the toolbar's parent, as the provider renders no DOM. */
async function menuElement() {
  return (await inMenu().findByRole('toolbar')).parentElement
}

async function selectLine(canvasElement: HTMLElement, line: RegExp) {
  const user = userEvent.setup()
  const editor = await selectEditorLine(canvasElement, line)
  const apply = async (
    name: RegExp,
    selector: string,
    role: 'button' | 'option' = 'button',
  ) => {
    await user.click(await inMenu().findByRole(role, { name }))
    const applied = editor.querySelector<HTMLElement>(selector)
    await expect(applied).not.toBeNull()
    return applied
  }
  return { user, editor, apply }
}

/**
 * The menu appears only once there's a non-empty text selection; toggling
 * Bold from the menu applies the mark.
 */
export const SelectionOpensMenuAndTogglesBold = meta.story({
  args: {},
  play: async ({ canvasElement }) => {
    const { apply } = await selectLine(canvasElement, /lorem ipsum/iu)
    await apply(/^bold$/iu, 'strong')
    await apply(/italic/iu, 'em')
  },
})

/**
 * Toolbar tooltips name the button with its shortcut and render inside the
 * menu, so pointing at them keeps the menu open.
 */
export const TooltipsStayInsideMenu = meta.story({
  args: {},
  play: async ({ canvasElement }) => {
    await selectEditorLine(canvasElement, /lorem ipsum/iu)
    const bold = await inMenu().findByRole('button', { name: /^bold$/iu })
    await userEvent.hover(bold)
    const menu = await menuElement()
    await waitFor(() =>
      expect(within(menu!).getByText('B', { selector: 'kbd' })).toBeTruthy(),
    )
  },
})

/**
 * Multi-block (no `singleBlock`): every group is available — heading select,
 * marks, alignment, lists, blockquote, code-block.
 */
export const MultiBlock = meta.story({
  args: {},
  play: async ({ canvasElement }) => {
    await selectEditorLine(canvasElement, /lorem ipsum/iu)
    await expectMenuButton(/^bold$/iu)
    await expectMenuButton(/italic/iu)
    await expectMenuButton(/bullet list/iu)
    await expectMenuButton(/blockquote/iu)
    await expectMenuButton(/align left/iu)
    await expectMenuCombobox(/block type/iu)
  },
})

/**
 * `singleBlock: { tag: 'inline' }` — the menu shows mark toggles only
 * (no heading select, no alignment, no list toggles).
 */
export const InlineSingleBlock = meta.story({
  args: {
    singleBlock: { tag: 'inline' },
    initialHtml: '<span>Inline only content</span>',
  },
  play: async ({ canvasElement }) => {
    await selectEditorLine(canvasElement, /inline only/iu)
    await expectMenuButton(/^bold$/iu)
    expectNoMenuCombobox(/block type/iu)
    expectNoMenuButton(/bullet list/iu)
    expectNoMenuButton(/align left/iu)
    expectNoMenuButton(/blockquote/iu)
  },
})

/**
 * `singleBlock: { tag: 'paragraph' }` — marks + alignment, no structural
 * changes.
 */
export const ParagraphSingleBlock = meta.story({
  args: {
    singleBlock: { tag: 'paragraph' },
  },
  play: async ({ canvasElement }) => {
    await selectEditorLine(canvasElement, /lorem ipsum/iu)
    await expectMenuButton(/^bold$/iu)
    await expectMenuButton(/align center/iu)
    expectNoMenuCombobox(/block type/iu)
    expectNoMenuButton(/bullet list/iu)
  },
})

/**
 * `singleBlock: { tag: 'heading' }` — heading-level select + marks +
 * alignment. Selecting H2 from the dropdown rewrites the active block.
 */
export const HeadingSingleBlock = meta.story({
  parameters: { a11y: { test: 'todo' } },
  args: {
    singleBlock: { tag: 'heading' },
    initialHtml: '<h1>Heading text</h1>',
  },
  play: async ({ canvasElement }) => {
    const { user, apply } = await selectLine(canvasElement, /heading text/iu)

    const blockTypeTrigger = await inMenu().findByRole('combobox', {
      name: /block type/iu,
    })
    await expectMenuButton(/^bold$/iu)
    expectNoMenuButton(/bullet list/iu)

    await user.click(blockTypeTrigger)
    await apply(/heading 2/iu, 'h2', 'option')
  },
})

/**
 * Explicit features whitelist — only the requested items appear in the
 * toolbar (in order) **and** other features are removed from the editor
 * schema, so e.g. `Cmd+I` is inert.
 */
export const ExplicitToolbar = meta.story({
  args: {
    features: ['bold', 'italic', 'separator', 'tags'],
  },
  play: async ({ canvasElement }) => {
    await selectEditorLine(canvasElement, /lorem ipsum/iu)
    await expectMenuButton(/^bold$/iu)
    await expectMenuButton(/italic/iu)
    await expectMenuCombobox(/block type/iu)
    expectNoMenuButton(/strikethrough/iu)
    expectNoMenuButton(/align left/iu)
    expectNoMenuButton(/bullet list/iu)
  },
})

/**
 * Single list item: only `bulletList` is requested. Renders as a one-button
 * toggle group; `orderedList` does not appear.
 */
export const SingleListItem = meta.story({
  args: {
    features: ['bold', ['bulletList']] as const,
  },
  play: async ({ canvasElement }) => {
    await selectEditorLine(canvasElement, /lorem ipsum/iu)
    await expectMenuButton(/^bold$/iu)
    await expectMenuButton(/bullet list/iu)
    expectNoMenuButton(/ordered list/iu)
  },
})

/**
 * Partial alignment: only the requested align buttons render, in order.
 */
export const PartialAlignment = meta.story({
  args: {
    features: [['alignLeft', 'alignCenter']] as const,
  },
  play: async ({ canvasElement }) => {
    await selectEditorLine(canvasElement, /lorem ipsum/iu)
    await expectMenuButton(/align left/iu)
    await expectMenuButton(/align center/iu)
    expectNoMenuButton(/align right/iu)
    expectNoMenuButton(/justify/iu)
  },
})

/**
 * Mixed: marks + explicit groups + heading. Implicit separators appear
 * around each group.
 */
export const GroupedToolbar = meta.story({
  args: {
    features: [
      'bold',
      'italic',
      ['alignLeft', 'alignRight'],
      ['bulletList', 'orderedList'],
      'tags',
    ] as const,
  },
  play: async ({ canvasElement }) => {
    await selectEditorLine(canvasElement, /lorem ipsum/iu)
    await expectMenuButton(/^bold$/iu)
    await expectMenuButton(/italic/iu)
    await expectMenuButton(/align left/iu)
    await expectMenuButton(/align right/iu)
    expectNoMenuButton(/align center/iu)
    await expectMenuButton(/bullet list/iu)
    await expectMenuButton(/ordered list/iu)
    await expectMenuCombobox(/block type/iu)
    const separators = inMenu().queryAllByRole('separator')
    expect(separators.length).toBeGreaterThanOrEqual(2)
  },
})

/**
 * Bullet list toggle wraps the selected block in a `<ul><li>` structure.
 */
export const TogglesBulletList = meta.story({
  args: {},
  play: async ({ canvasElement }) => {
    const { apply } = await selectLine(canvasElement, /lorem ipsum/iu)
    await apply(/bullet list/iu, 'ul li')
  },
})

/**
 * The block-type popup portals into the menu too, so opening it does not blur
 * the toolbar into hiding and leave the list orphaned on screen.
 */
export const BlockTypeSelectSurvivesOpening = meta.story({
  args: {},
  play: async ({ canvasElement }) => {
    const user = userEvent.setup()
    await selectEditorLine(canvasElement, /lorem ipsum/iu)

    await user.click(
      await inMenu().findByRole('combobox', { name: /block type/iu }),
    )
    const listbox = await inMenu().findByRole('listbox')

    expect((await menuElement())?.contains(listbox)).toBe(true)
    await expectMenuCombobox(/block type/iu)
  },
})

/**
 * The link button opens a popover rather than a modal. The popup portals into
 * the menu element, so the menu stays connected while the form has focus —
 * `hide()` detaches that element, which would strip the popup's anchor.
 */
export const LinkPopoverSurvivesFormFocus = meta.story({
  parameters: { a11y: { test: 'todo' } },
  args: {},
  play: async ({ canvasElement }) => {
    const { user, editor } = await selectLine(canvasElement, /lorem ipsum/iu)

    await clickMenuButtonUntil(user, /^link$/iu, () =>
      Boolean(inMenu().queryByRole('radiogroup')),
    )

    const menu = await menuElement()
    const url = await inMenu().findByRole('textbox', { name: 'URL' })
    await user.type(url, 'https://example.com')

    const form = inMenu().getByRole('radiogroup')
    expect(form).toBeVisible()
    expect(menu?.isConnected).toBe(true)
    expect(menu?.contains(form)).toBe(true)

    await user.click(inMenu().getByRole('button', { name: 'Add link' }))
    await waitFor(() => {
      expect(editor.querySelector('a[data-link="external"]')).not.toBeNull()
    })
    expect(editor.textContent).toContain('Lorem ipsum dolor sit amet')
  },
})

/** On a linked selection the button opens as "Edit link" and offers removal. */
export const RemovesLinkFromPopover = meta.story({
  parameters: { a11y: { test: 'todo' } },
  args: {
    initialHtml:
      '<p><a data-link="external" href="https://example.com">Lorem ipsum dolor sit amet</a></p>',
  },
  play: async ({ canvasElement }) => {
    const { user, editor } = await selectLine(canvasElement, /lorem ipsum/iu)
    expect(editor.querySelector('a[data-link]')).not.toBeNull()

    await clickMenuButtonUntil(user, /^edit link$/iu, () =>
      Boolean(inMenu().queryByRole('button', { name: 'Remove link' })),
    )
    await clickMenuButtonUntil(
      user,
      /^remove link$/iu,
      () => editor.querySelector('a[data-link]') === null,
    )
    expect(editor.textContent).toContain('Lorem ipsum dolor sit amet')
  },
})

const LINKED_HTML =
  '<p><a data-link="external" href="https://example.com">Lorem ipsum dolor sit amet</a></p>'

/** Clicking the link selects it and opens the picker; returns the user session. */
async function openPickerByClickingLink(canvasElement: HTMLElement) {
  const user = userEvent.setup()
  await user.click(await within(canvasElement).findByText(/lorem ipsum/iu))
  await waitFor(() => {
    expect(inMenu().queryByRole('radiogroup')).not.toBeNull()
  })
  return user
}

/** Clicking a link edits it; following the href belongs to the preview. */
export const ClickingLinkOpensEditor = meta.story({
  parameters: { a11y: { test: 'todo' } },
  args: { initialHtml: LINKED_HTML },
  play: async ({ canvasElement }) => {
    await openPickerByClickingLink(canvasElement)
    expect(
      inMenu().getByRole('button', { name: 'Remove link' }),
    ).toBeInTheDocument()
  },
})

/** The picker follows the menu: when the toolbar hides, it closes with it. */
export const LinkPopoverClosesWithMenu = meta.story({
  parameters: { a11y: { test: 'todo' } },
  args: { initialHtml: LINKED_HTML },
  play: async ({ canvasElement }) => {
    const user = await openPickerByClickingLink(canvasElement)

    await user.click(canvasElement.ownerDocument.body)
    await waitFor(() => {
      expect(inMenu().queryByRole('radiogroup')).toBeNull()
    })
  },
})

/** The link item does not depend on an `assets` config: assets are one destination of three. */
export const LinkWithoutAssetConfig = meta.story({
  args: {},
  play: async ({ canvasElement }) => {
    await selectEditorLine(canvasElement, /lorem ipsum/iu)
    await expectMenuButton(/^bold$/iu)
    await expectMenuButton(/^link$/iu)
  },
})

/**
 * Inside a code block none of link, alignment or lists can apply — their
 * buttons are disabled instead of silently doing nothing.
 */
export const DisablesActionsInCodeBlock = meta.story({
  args: {
    assets: { accept: ['image'] },
    initialHtml: '<pre><code>const value = 1</code></pre>',
  },
  play: async ({ canvasElement }) => {
    await selectEditorLine(canvasElement, /const value/iu)
    await expect(
      await inMenu().findByRole('button', { name: /^link$/iu }),
    ).toBeDisabled()
    expectMenuButtonsDisabled(/align left/iu, /bullet list/iu, /ordered list/iu)
  },
})

/**
 * With an asset block node selected, text-level actions are disabled while
 * block wrappers such as lists still apply.
 */
let nodeSelectionEditor: Editor | null = null

export const DisablesActionsOnAssetNodeSelection = meta.story({
  args: {
    assets: { accept: ['image'] },
    initialHtml:
      '<p>Lorem ipsum dolor sit amet</p>' +
      '<div data-asset-id="a1b2c3d4-1234-4abc-8def-1234567890ab" data-asset-kind="image" data-asset-width="800" data-asset-height="500"></div>',
    onEditor: (editor) => {
      nodeSelectionEditor = editor
    },
  },
  play: async ({ canvasElement }) => {
    await selectEditorLine(canvasElement, /lorem ipsum/iu)
    await expectMenuButton(/^link$/iu)

    const editor = nodeSelectionEditor!
    let assetPos = -1
    editor.state.doc.descendants((node, pos) => {
      if (node.type.name === 'asset') assetPos = pos
      return assetPos === -1
    })
    editor.commands.setNodeSelection(assetPos)

    await waitFor(() => expectMenuButtonsDisabled(/^link$/iu))
    expectMenuButtonsDisabled(/align left/iu)
    expect(
      inMenu().getByRole('button', { name: /bullet list/iu }),
    ).toBeEnabled()
    const node = canvasElement.querySelector('.node-asset')!
    const outlined = [node, ...node.querySelectorAll('*')].filter(
      (element) => getComputedStyle(element).outlineStyle !== 'none',
    )
    expect(outlined).toHaveLength(1)
  },
})

let captionEditor: Editor | null = null

/** In a `figure` field "Show caption" off stores `false` and hides the figcaption in place; on inherits the caption again. */
export const TogglesAssetCaption = meta.story({
  decorators: [withLibraryRecord],
  args: {
    assets: { accept: ['image'], figure: true },
    initialHtml:
      '<p>Lorem ipsum dolor sit amet</p>' +
      `<div data-asset-id="${ASSET_ID}" data-asset-kind="image"></div>`,
    onEditor: (editor) => {
      captionEditor = editor
    },
  },
  play: async ({ canvasElement }) => {
    const editor = captionEditor!
    const storedCaption = () => editor.state.doc.lastChild?.attrs['caption']
    editor
      .chain()
      .focus()
      .setNodeSelection(editor.state.doc.content.size - 1)
      .run()

    const toggle = await inMenu().findByRole('button', {
      name: 'Show caption',
    })
    const figcaption = canvasElement.querySelector('figcaption')!
    await expect(toggle).toHaveAttribute('aria-pressed', 'true')
    await expect(figcaption).toHaveTextContent('Harbour at dawn')
    await expect(figcaption).toBeVisible()

    toggle.focus()
    await userEvent.keyboard(' ')
    await waitFor(() => expect(storedCaption()).toBe(false))
    await expect(
      inMenu().getByRole('button', { name: 'Show caption' }),
    ).toHaveAttribute('aria-pressed', 'false')
    await expect(canvasElement.querySelector('figcaption')).not.toBeVisible()

    await userEvent.click(
      inMenu().getByRole('button', { name: 'Show caption' }),
    )
    await waitFor(() => expect(storedCaption()).toBeNull())
    await expect(canvasElement.querySelector('figcaption')).toHaveTextContent(
      'Harbour at dawn',
    )
  },
})

let goneEditor: Editor | null = null

/** An image deleted from the library shows a removed placeholder; its edit button stays in the menu, disabled. */
export const DisablesEditForGoneAsset = meta.story({
  decorators: [withGoneAsset],
  args: {
    assets: { accept: ['image'] },
    initialHtml:
      '<p>Lorem ipsum dolor sit amet</p>' +
      `<div data-asset-id="${ASSET_ID}" data-asset-kind="image"></div>`,
    onEditor: (editor) => {
      goneEditor = editor
    },
  },
  play: async ({ canvasElement }) => {
    const editor = goneEditor!
    editor
      .chain()
      .focus()
      .setNodeSelection(editor.state.doc.content.size - 1)
      .run()

    await expect(
      await inMenu().findByRole('button', { name: /edit image/iu }),
    ).toBeDisabled()
    await expect(
      within(canvasElement).getByText('This asset is no longer in the library'),
    ).toBeVisible()
    await expect(canvasElement.querySelector('img')).toBeNull()
  },
})

/**
 * Block insertion lives in the floating menu now — the bubble menu never
 * offers "Insert asset", even with an `assets` config.
 */
export const NoInsertAssetInBubbleMenu = meta.story({
  args: {
    assets: { accept: ['image', 'video'] },
  },
  play: async ({ canvasElement }) => {
    await selectEditorLine(canvasElement, /lorem ipsum/iu)
    await expectMenuButton(/^link$/iu)
    expectNoMenuButton(/insert asset/iu)
  },
})

/**
 * Alignment toggle adds the matching `text-align` style to the active block.
 */
export const TogglesAlignment = meta.story({
  args: {},
  play: async ({ canvasElement }) => {
    const { apply } = await selectLine(canvasElement, /lorem ipsum/iu)
    const aligned = await apply(/align center/iu, '[style*="text-align"]')
    await expect(aligned!.style.textAlign).toBe('center')
  },
})
