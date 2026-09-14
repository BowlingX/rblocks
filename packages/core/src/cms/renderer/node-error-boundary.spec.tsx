import { act, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import * as Y from 'yjs'

import { type PropsOf, defineComponent, field } from '#schema'
import { renderWithTheme } from '#ui/__tests__/render-with-theme.jsx'

import { type SchemaRegistry, createPageDocument } from '../document.js'
import { type ComponentRegistry, PageRenderer } from './index.js'

const bannerSchema = defineComponent({
  type: 'banner',
  displayLabel: 'Banner',
  props: field.object({ text: field.string() }),
  defaultValues: () => ({ text: '' }),
})

const registry = { banner: bannerSchema } satisfies SchemaRegistry

function Banner({ text }: PropsOf<typeof bannerSchema>) {
  if (text === 'boom') throw new Error('Banner text is invalid')
  return <p>{text}</p>
}

const componentRegistry: ComponentRegistry<typeof registry> = {
  banner: { schema: bannerSchema, component: Banner },
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('editor node error boundary', () => {
  it('keeps a crashing node on the canvas and renders it again once its props change', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const doc = createPageDocument({ ydoc: new Y.Doc(), registry })
    const brokenId = doc.addNode('root', 'banner', { text: 'boom' })
    doc.addNode('root', 'banner', { text: 'Sibling' })

    renderWithTheme(
      <PageRenderer doc={doc} registry={componentRegistry} editorMode />,
    )

    const alert = screen.getByRole('alert')
    expect(alert).toHaveTextContent('Banner could not be rendered')
    expect(alert).toHaveTextContent('Banner text is invalid')
    expect(alert.closest(`[data-node-id="${brokenId}"]`)).not.toBeNull()
    expect(screen.getByText('Sibling')).toBeInTheDocument()

    await act(async () => {
      const props = doc.getNode(brokenId)?.props as unknown as { text: string }
      props.text = 'Fixed'
    })

    expect(screen.queryByRole('alert')).toBeNull()
    expect(screen.getByText('Fixed')).toBeInTheDocument()
  })
})
