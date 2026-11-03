import { createIntl } from 'react-intl'
import { expect, it } from 'vitest'

import { outlineLabelText } from './node-label.js'

const intl = createIntl({ locale: 'en' })

it('shows a label text as is and localizes the slot and symbol placeholders', () => {
  expect(outlineLabelText({ kind: 'text', text: 'Hero' }, intl)).toBe('Hero')
  expect(outlineLabelText({ kind: 'slot', slotName: 'content' }, intl)).toBe(
    'Slot: "content"',
  )
  expect(outlineLabelText({ kind: 'symbol' }, intl)).toBe('Symbol')
})
