import { useState } from 'react'

import { expect, fn, userEvent, waitFor, within } from 'storybook/test'

import preview from '#.storybook/preview'

import { SearchInput } from './search-input.js'

const onValueChange = fn()

function Host() {
  const [value, setValue] = useState('')
  return (
    <div style={{ width: 320 }}>
      <SearchInput
        value={value}
        onValueChange={(next) => {
          onValueChange(next)
          setValue(next)
        }}
        aria-label="Search users"
        placeholder="Search users…"
      />
    </div>
  )
}

const meta = preview.meta({
  title: 'UI/SearchInput',
  component: SearchInput,
  beforeEach: () => {
    onValueChange.mockClear()
  },
})

/** Typing commits once after the debounce; Escape clears immediately. */
export const Default = meta.story({
  render: () => <Host />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const input = canvas.getByLabelText('Search users')
    await userEvent.type(input, 'ada')
    await waitFor(() => expect(onValueChange).toHaveBeenLastCalledWith('ada'))
    await userEvent.keyboard('{Escape}')
    await expect(input).toHaveValue('')
    await expect(onValueChange).toHaveBeenLastCalledWith('')
  },
})
