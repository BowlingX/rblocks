import { expect, fn, userEvent, within } from 'storybook/test'
import * as Y from 'yjs'

import preview from '#.storybook/preview'
import { createPageDocument } from '#cms'
import { ComponentPropsForm } from '#editor'
import { DocumentNavigation } from '#editor/document-navigation.jsx'
import { getActiveEditorStore } from '#editor/editor-store-context.jsx'

const SYMBOL_ID = '0199a000-0000-7000-8000-000000000010'
const onSymbolStackChange = fn()

function createDocument(withSymbol: boolean) {
  const doc = createPageDocument({ ydoc: new Y.Doc(), registry: {} })
  const nodeId = withSymbol
    ? doc.addSymbolRef('root', SYMBOL_ID, 'Header')
    : null
  getActiveEditorStore().setState({ selectedNodeId: nodeId })
  return doc
}

function Inspector({ withSymbol }: { withSymbol: boolean }) {
  const doc = createDocument(withSymbol)
  return (
    <DocumentNavigation
      doc={doc}
      registry={{}}
      symbolStack={[]}
      onSymbolStackChange={onSymbolStackChange}
    >
      <ComponentPropsForm doc={doc} registry={{}} />
    </DocumentNavigation>
  )
}

const meta = preview.meta({
  title: 'Editor/PropsForm/Selection',
  component: Inspector,
  parameters: { layout: 'padded' },
})

/** Without a selection the inspector says so. */
export const NothingSelected = meta.story({
  args: { withSymbol: false },
  play: async ({ canvasElement }) => {
    await expect(
      await within(canvasElement).findByText('Nothing selected.'),
    ).toBeInTheDocument()
  },
})

/** A selected symbol names it and opens it for editing. */
export const SelectedSymbol = meta.story({
  args: { withSymbol: true },
  beforeEach: () => onSymbolStackChange.mockClear(),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByText('Header')
    await userEvent.click(canvas.getByRole('button', { name: 'Edit symbol' }))
    await expect(onSymbolStackChange).toHaveBeenCalledWith([SYMBOL_ID])
  },
})
