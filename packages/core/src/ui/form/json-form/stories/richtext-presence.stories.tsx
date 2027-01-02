'use client'

import { type CSSProperties, useState } from 'react'

import type { HocuspocusProvider } from '@hocuspocus/provider'
import type { RJSFSchema, UiSchema } from '@rjsf/utils'

import { HocuspocusRoomContext } from '@hocuspocus/provider-react'
import { expect, userEvent, waitFor, within } from 'storybook/test'
import * as Y from 'yjs'

import preview from '#.storybook/preview'
import { createVirtualAwareness } from '#editor/virtual-room'
import '#ui/form/json-form/theme/fields/richtext-field/richtext-field.jsx'
import {
  clickControl,
  hoverContent,
} from '#tiptap/__fixtures__/content-controls-play.js'
import { pm } from '#tiptap/__fixtures__/pm-builder.js'
import { nextFrame } from '#ui/__fixtures__/pointer-events.js'
import { createYMapProxy } from '#yjs'

import { JsonForm } from '../json-form.js'
import { YjsFormProvider } from '../theme/yjs-form-provider.js'

const TRIPS = pm.doc(
  pm.p('Three days out of the old harbour.'),
  pm.table(['Day', 'Distance'], ['Monday', '12 km'], ['Tuesday', '9 km']),
)

const LINES = pm.doc(
  ...Array.from({ length: 60 }, (_, index) => pm.p(`Line ${index + 1}`)),
)

const ADA = { clientId: 2, user: { name: 'Ada', color: '#b83280' } }

const schema: RJSFSchema = {
  type: 'object',
  properties: {
    content: { type: 'object', additionalProperties: true, title: 'Content' },
  },
}

const uiSchema: UiSchema = {
  content: { 'ui:field': 'RichTextField', 'ui:options': { tables: {} } },
}

const column: CSSProperties = { width: 320 }

const awareness = createVirtualAwareness(1)
const room = { provider: { awareness } as unknown as HocuspocusProvider }

/** A field Ada edits as well. */
function SharedField({ content = TRIPS }: { content?: typeof TRIPS }) {
  const [proxy] = useState(() => {
    const doc = new Y.Doc()
    const data = createYMapProxy(doc.getMap<unknown>('data'), { doc })
    data['content'] = content
    return data
  })
  return (
    <HocuspocusRoomContext value={room}>
      <YjsFormProvider proxy={proxy}>
        <div style={column}>
          <JsonForm schema={schema} uiSchema={uiSchema} formData={{}} />
        </div>
      </YjsFormProvider>
    </HocuspocusRoomContext>
  )
}

const meta = preview.meta({
  title: 'UI/Form/JSONForm/RichTextField Presence',
  component: SharedField,
  parameters: { layout: 'centered' },
})

const inPage = () => within(document.body)

/** Has Ada select what the field's own editor shares now. */
async function placeAda() {
  const cursorOf = () => awareness.getLocalState()?.['cursor']
  await waitFor(() => expect(cursorOf()).toBeTruthy())
  awareness.setRemoteState(ADA.clientId, {
    user: ADA.user,
    cursor: cursorOf(),
  })
}

/** The name at someone's caret goes along into the large editor; with a row selected the caret stands in the text of its last cell. */
export const InTheDialog = meta.story({
  play: async ({ canvasElement }) => {
    const field = within(canvasElement)
    await hoverContent(await field.findByText('Tuesday'))
    await clickControl('Options for row 3')
    await userEvent.keyboard('{Escape}')
    await placeAda()
    await waitFor(() => expect(inPage().getByText('Ada')).toBeVisible())
    const cell = field.getByRole('cell', { name: '9 km' })
    expect(cell.querySelector('p [style*="anchor-name"]')).not.toBeNull()

    await userEvent.click(
      field.getByRole('button', { name: 'Open in large editor' }),
    )
    const dialog = await inPage().findByRole('dialog')
    await waitFor(() =>
      expect(dialog).toContainElement(inPage().getByText('Ada')),
    )
  },
})

/** Scrolls until a line is half out of view at the top. */
function scrollIntoHalf(line: HTMLElement) {
  const scroller = line.closest('.tiptap')!.parentElement!.parentElement!
  const { top, height } = line.getBoundingClientRect()
  scroller.scrollTop += top + height / 2 - scroller.getBoundingClientRect().top
  return scroller
}

/** The text alone scrolls, also with Ada's caret out of view below. */
async function expectNoOverflow(scroller: HTMLElement) {
  scroller.scrollTop = 0
  // The name moves along a frame after the scroll.
  await nextFrame()
  await nextFrame()
  const { scrollHeight, clientHeight } = scroller.parentElement!.parentElement!
  expect(scrollHeight).toBe(clientHeight)
}

/** Ada's name is under her caret, with its square corner at it. */
function expectNameBelow(line: HTMLElement) {
  const caret = line.querySelector('[style*="anchor-name"]')!
  const name = inPage().getByText('Ada')
  const box = name.getBoundingClientRect()
  const corner = name.nextElementSibling!.getBoundingClientRect()
  const { left, bottom } = caret.getBoundingClientRect()
  expect(box.top).toBeCloseTo(bottom, 0)
  expect(corner.top).toBeCloseTo(box.top, 0)
  expect(corner.left).toBeCloseTo(left, 0)
  expect(corner.height).toBeLessThan(box.height)
}

/** The name flips below the caret where the text scrolls out, clear of the label and the toolbar. */
export const AtTheScrolledEdge = meta.story({
  args: { content: LINES },
  play: async ({ canvasElement }) => {
    const field = within(canvasElement)
    const line = await field.findByText('Line 30')
    await userEvent.click(line)
    await placeAda()
    await waitFor(() => expect(inPage().getByText('Ada')).toBeVisible())
    const scroller = scrollIntoHalf(line)
    await waitFor(() => expectNameBelow(line))
    await expectNoOverflow(scroller)

    await userEvent.click(
      field.getByRole('button', { name: 'Open in large editor' }),
    )
    const dialog = await inPage().findByRole('dialog')
    const moved = await within(dialog).findByText('Line 30')
    await waitFor(() => {
      scrollIntoHalf(moved)
      expectNameBelow(moved)
    })
    await expectNoOverflow(scrollIntoHalf(moved))
  },
})
