'use client'

import type { Meta, StoryObj } from '@storybook/react-vite'

import { EditorContent } from '@tiptap/react'
import { expect, userEvent, within } from 'storybook/test'

import type { RichTextFieldMeta, SingleBlockConfig } from '#schema'

import { selectEditorLine } from '#tiptap/__fixtures__/select-editor-line.js'
import { useTestEditor } from '#tiptap/__fixtures__/use-test-editor.js'
import { usePortalContainer } from '#ui/theme'

import { RichtextBubbleMenu } from './richtext-bubble-menu.js'

interface HarnessProps {
  initialHtml?: string
  singleBlock?: SingleBlockConfig | null
  features?: RichTextFieldMeta['features']
}

function Harness({ initialHtml, singleBlock = null, features }: HarnessProps) {
  const editor = useTestEditor({ initialHtml, singleBlock, features })
  const portalContainer = usePortalContainer()
  return (
    <div style={{ padding: 16 }}>
      <EditorContent editor={editor} />
      <RichtextBubbleMenu
        editor={editor}
        singleBlock={singleBlock}
        features={features}
        appendTo={portalContainer}
        pluginKey="story-bubble"
      />
    </div>
  )
}

const meta: Meta<typeof Harness> = {
  title: 'TipTap/RichtextBubbleMenu',
  component: Harness,
}
export default meta
type Story = StoryObj<typeof Harness>

const inMenu = () => within(document.body)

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
export const SelectionOpensMenuAndTogglesBold: Story = {
  args: {},
  play: async ({ canvasElement }) => {
    const user = userEvent.setup()
    const editor = await selectEditorLine(canvasElement, /lorem ipsum/i)

    const bold = await inMenu().findByRole('button', { name: /^bold$/i })
    await user.click(bold)
    await expect(editor.querySelector('strong')).not.toBeNull()

    const italic = await inMenu().findByRole('button', { name: /italic/i })
    await user.click(italic)
    await expect(editor.querySelector('em')).not.toBeNull()
  },
}

/**
 * Multi-block (no `singleBlock`): every group is available — heading select,
 * marks, alignment, lists, blockquote, code-block.
 */
export const MultiBlock: Story = {
  args: {},
  play: async ({ canvasElement }) => {
    await selectEditorLine(canvasElement, /lorem ipsum/i)
    await expectMenuButton(/^bold$/i)
    await expectMenuButton(/italic/i)
    await expectMenuButton(/bullet list/i)
    await expectMenuButton(/blockquote/i)
    await expectMenuButton(/align left/i)
    await expectMenuCombobox(/block type/i)
  },
}

/**
 * `singleBlock: { tag: 'inline' }` — the menu shows mark toggles only
 * (no heading select, no alignment, no list toggles).
 */
export const InlineSingleBlock: Story = {
  args: {
    singleBlock: { tag: 'inline' },
    initialHtml: '<span>Inline only content</span>',
  },
  play: async ({ canvasElement }) => {
    await selectEditorLine(canvasElement, /inline only/i)
    await expectMenuButton(/^bold$/i)
    expectNoMenuCombobox(/block type/i)
    expectNoMenuButton(/bullet list/i)
    expectNoMenuButton(/align left/i)
    expectNoMenuButton(/blockquote/i)
  },
}

/**
 * `singleBlock: { tag: 'paragraph' }` — marks + alignment, no structural
 * changes.
 */
export const ParagraphSingleBlock: Story = {
  args: {
    singleBlock: { tag: 'paragraph' },
  },
  play: async ({ canvasElement }) => {
    await selectEditorLine(canvasElement, /lorem ipsum/i)
    await expectMenuButton(/^bold$/i)
    await expectMenuButton(/align center/i)
    expectNoMenuCombobox(/block type/i)
    expectNoMenuButton(/bullet list/i)
  },
}

/**
 * `singleBlock: { tag: 'heading' }` — heading-level select + marks +
 * alignment. Selecting H2 from the dropdown rewrites the active block.
 */
export const HeadingSingleBlock: Story = {
  args: {
    singleBlock: { tag: 'heading' },
    initialHtml: '<h1>Heading text</h1>',
  },
  play: async ({ canvasElement }) => {
    const user = userEvent.setup()
    const editor = await selectEditorLine(canvasElement, /heading text/i)

    const blockTypeTrigger = await inMenu().findByRole('combobox', {
      name: /block type/i,
    })
    await expectMenuButton(/^bold$/i)
    expectNoMenuButton(/bullet list/i)

    await user.click(blockTypeTrigger)
    const h2Option = await inMenu().findByRole('option', {
      name: /heading 2/i,
    })
    await user.click(h2Option)
    await expect(editor.querySelector('h2')).not.toBeNull()
  },
}

/**
 * Explicit features whitelist — only the requested items appear in the
 * toolbar (in order) **and** other features are removed from the editor
 * schema, so e.g. `Cmd+I` is inert.
 */
export const ExplicitToolbar: Story = {
  args: {
    features: ['bold', 'italic', 'separator', 'tags'],
  },
  play: async ({ canvasElement }) => {
    await selectEditorLine(canvasElement, /lorem ipsum/i)
    await expectMenuButton(/^bold$/i)
    await expectMenuButton(/italic/i)
    await expectMenuCombobox(/block type/i)
    expectNoMenuButton(/strikethrough/i)
    expectNoMenuButton(/align left/i)
    expectNoMenuButton(/bullet list/i)
  },
}

/**
 * Single list item: only `bulletList` is requested. Renders as a one-button
 * toggle group; `orderedList` does not appear.
 */
export const SingleListItem: Story = {
  args: {
    features: ['bold', ['bulletList']] as const,
  },
  play: async ({ canvasElement }) => {
    await selectEditorLine(canvasElement, /lorem ipsum/i)
    await expectMenuButton(/^bold$/i)
    await expectMenuButton(/bullet list/i)
    expectNoMenuButton(/ordered list/i)
  },
}

/**
 * Partial alignment: only the requested align buttons render, in order.
 */
export const PartialAlignment: Story = {
  args: {
    features: [['alignLeft', 'alignCenter']] as const,
  },
  play: async ({ canvasElement }) => {
    await selectEditorLine(canvasElement, /lorem ipsum/i)
    await expectMenuButton(/align left/i)
    await expectMenuButton(/align center/i)
    expectNoMenuButton(/align right/i)
    expectNoMenuButton(/justify/i)
  },
}

/**
 * Mixed: marks + explicit groups + heading. Implicit separators appear
 * around each group.
 */
export const GroupedToolbar: Story = {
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
    await selectEditorLine(canvasElement, /lorem ipsum/i)
    await expectMenuButton(/^bold$/i)
    await expectMenuButton(/italic/i)
    await expectMenuButton(/align left/i)
    await expectMenuButton(/align right/i)
    expectNoMenuButton(/align center/i)
    await expectMenuButton(/bullet list/i)
    await expectMenuButton(/ordered list/i)
    await expectMenuCombobox(/block type/i)
    const separators = inMenu().queryAllByRole('separator')
    expect(separators.length).toBeGreaterThanOrEqual(2)
  },
}

/**
 * Bullet list toggle wraps the selected block in a `<ul><li>` structure.
 */
export const TogglesBulletList: Story = {
  args: {},
  play: async ({ canvasElement }) => {
    const user = userEvent.setup()
    const editor = await selectEditorLine(canvasElement, /lorem ipsum/i)

    const bullet = await inMenu().findByRole('button', { name: /bullet list/i })
    await user.click(bullet)
    await expect(editor.querySelector('ul li')).not.toBeNull()
  },
}

/**
 * Alignment toggle adds the matching `text-align` style to the active block.
 */
export const TogglesAlignment: Story = {
  args: {},
  play: async ({ canvasElement }) => {
    const user = userEvent.setup()
    const editor = await selectEditorLine(canvasElement, /lorem ipsum/i)

    const center = await inMenu().findByRole('button', {
      name: /align center/i,
    })
    await user.click(center)

    const aligned = editor.querySelector('[style*="text-align"]')
    await expect(aligned).not.toBeNull()
    await expect((aligned as HTMLElement).style.textAlign).toBe('center')
  },
}
