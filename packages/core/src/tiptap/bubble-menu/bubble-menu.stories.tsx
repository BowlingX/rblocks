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
import {
  galleryStoryHandlers,
  withGalleryProviders,
} from '#tiptap/__fixtures__/asset-gallery-story-fixtures.jsx'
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
 * Clicks the menu button until `done` reports the effect landed: the bubble
 * menu re-renders on every selection change and transaction, so a click on
 * a node detached by that churn is silently swallowed.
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
        if (button) await user.click(button)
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

function expectNoMenuButton(name: RegExp) {
  expect(inMenu().queryByRole('button', { name })).toBeNull()
}

function expectNoMenuCombobox(name: RegExp) {
  expect(inMenu().queryByRole('combobox', { name })).toBeNull()
}

/**
 * Default selection-following behavior: the menu only appears once the user
 * has a non-empty text selection, and toggling Bold from the menu applies
 * the mark.
 */
export const SelectionOpensMenuAndTogglesBold = meta.story({
  args: {},
  play: async ({ canvasElement }) => {
    const user = userEvent.setup()
    const editor = await selectEditorLine(canvasElement, /lorem ipsum/iu)

    const bold = await inMenu().findByRole('button', { name: /^bold$/iu })
    await user.click(bold)
    await expect(editor.querySelector('strong')).not.toBeNull()

    const italic = await inMenu().findByRole('button', { name: /italic/iu })
    await user.click(italic)
    await expect(editor.querySelector('em')).not.toBeNull()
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
  args: {
    singleBlock: { tag: 'heading' },
    initialHtml: '<h1>Heading text</h1>',
  },
  play: async ({ canvasElement }) => {
    const user = userEvent.setup()
    const editor = await selectEditorLine(canvasElement, /heading text/iu)

    const blockTypeTrigger = await inMenu().findByRole('combobox', {
      name: /block type/iu,
    })
    await expectMenuButton(/^bold$/iu)
    expectNoMenuButton(/bullet list/iu)

    await user.click(blockTypeTrigger)
    const h2Option = await inMenu().findByRole('option', {
      name: /heading 2/iu,
    })
    await user.click(h2Option)
    await expect(editor.querySelector('h2')).not.toBeNull()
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
    const user = userEvent.setup()
    const editor = await selectEditorLine(canvasElement, /lorem ipsum/iu)

    const bullet = await inMenu().findByRole('button', {
      name: /bullet list/iu,
    })
    await user.click(bullet)
    await expect(editor.querySelector('ul li')).not.toBeNull()
  },
})

/**
 * A richtext field with an `assets` config shows the "Link asset" toolbar
 * item; picking an asset wraps the selection in an asset link mark, and
 * "Remove asset link" strips it again.
 */
export const LinkAssetFromGallery = meta.story({
  args: {
    assets: { accept: ['image'], image: { widths: [400, 800] } },
  },
  beforeEach({ msw }) {
    msw.use(...galleryStoryHandlers)
  },
  decorators: [withGalleryProviders],
  play: async ({ canvasElement }) => {
    const user = userEvent.setup()
    const ownerDoc = canvasElement.ownerDocument
    const editor = await selectEditorLine(canvasElement, /lorem ipsum/iu)

    await clickMenuButtonUntil(user, /^link asset$/iu, () =>
      Boolean(ownerDoc.querySelector('[role="dialog"]')),
    )

    const hasSunsetLink = () =>
      Boolean(editor.querySelector('a[data-asset-link-id="asset-sunset"]'))
    await waitFor(
      async () => {
        if (!hasSunsetLink()) {
          const row = inMenu().queryByText('Sunset')
          if (row) await user.click(row)
        }
        expect(hasSunsetLink()).toBe(true)
      },
      { timeout: 10_000 },
    )
    expect(editor.textContent).toContain('Lorem ipsum dolor sit amet')

    await selectEditorLine(canvasElement, /lorem ipsum/iu)
    await clickMenuButtonUntil(
      user,
      /remove asset link/iu,
      () => editor.querySelector('a[data-asset-link-id]') === null,
    )
    expect(editor.textContent).toContain('Lorem ipsum dolor sit amet')
  },
})

/**
 * Without an `assets` config the link item never renders, even in the
 * default auto toolbar.
 */
export const AssetLinkHiddenWithoutConfig = meta.story({
  args: {},
  play: async ({ canvasElement }) => {
    await selectEditorLine(canvasElement, /lorem ipsum/iu)
    await expectMenuButton(/^bold$/iu)
    expectNoMenuButton(/link asset/iu)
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
      await inMenu().findByRole('button', { name: /^link asset$/iu }),
    ).toBeDisabled()
    expect(
      inMenu().getByRole('button', { name: /align left/iu }),
    ).toBeDisabled()
    expect(
      inMenu().getByRole('button', { name: /bullet list/iu }),
    ).toBeDisabled()
    expect(
      inMenu().getByRole('button', { name: /ordered list/iu }),
    ).toBeDisabled()
  },
})

/**
 * With an asset block node selected, text-level actions cannot apply and are
 * disabled.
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
    await expectMenuButton(/^link asset$/iu)

    const editor = nodeSelectionEditor!
    let assetPos = -1
    editor.state.doc.descendants((node, pos) => {
      if (node.type.name === 'asset') assetPos = pos
      return assetPos === -1
    })
    editor.commands.setNodeSelection(assetPos)

    await waitFor(() => {
      expect(
        inMenu().getByRole('button', { name: /^link asset$/iu }),
      ).toBeDisabled()
    })
    expect(
      inMenu().getByRole('button', { name: /align left/iu }),
    ).toBeDisabled()
    expect(
      inMenu().getByRole('button', { name: /bullet list/iu }),
    ).toBeDisabled()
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
    await expectMenuButton(/^link asset$/iu)
    expectNoMenuButton(/insert asset/iu)
  },
})

/**
 * Alignment toggle adds the matching `text-align` style to the active block.
 */
export const TogglesAlignment = meta.story({
  args: {},
  play: async ({ canvasElement }) => {
    const user = userEvent.setup()
    const editor = await selectEditorLine(canvasElement, /lorem ipsum/iu)

    const center = await inMenu().findByRole('button', {
      name: /align center/iu,
    })
    await user.click(center)

    const aligned = editor.querySelector('[style*="text-align"]')
    await expect(aligned).not.toBeNull()
    await expect((aligned as HTMLElement).style.textAlign).toBe('center')
  },
})
