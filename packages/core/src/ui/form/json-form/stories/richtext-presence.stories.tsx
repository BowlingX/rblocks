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
import { createYMapProxy } from '#yjs'

import { JsonForm } from '../json-form.js'
import { YjsFormProvider } from '../theme/yjs-form-provider.js'

const TRIPS = pm.doc(
  pm.p('Three days out of the old harbour.'),
  pm.table(['Day', 'Distance'], ['Monday', '12 km'], ['Tuesday', '9 km']),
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
function SharedField() {
  const [proxy] = useState(() => {
    const doc = new Y.Doc()
    const data = createYMapProxy(doc.getMap<unknown>('data'), { doc })
    data['content'] = TRIPS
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
