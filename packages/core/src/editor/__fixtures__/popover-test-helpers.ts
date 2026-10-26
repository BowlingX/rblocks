import { type userEvent, waitFor, within } from 'storybook/test'

import { waitForFocusWithin } from '#ui/__fixtures__/wait-for-focus.js'

/**
 * The Storybook play-context `userEvent` is already a fully set-up instance
 * (you don't call `.setup()` on it). Helpers below take this instance so the
 * instrumentation set up by Storybook is preserved end-to-end.
 */
export type UserEvent = ReturnType<typeof userEvent.setup>

/**
 * Click the first object-preview popover trigger inside `canvasElement` and
 * return the userEvent + queries scoped to its owner document. The trigger
 * is the readonly button input rendered by `<ObjectPreview>` for deeply
 * nested objects.
 */
export async function openItemPopover(
  canvasElement: HTMLElement,
  user: UserEvent,
) {
  const ownerDoc = canvasElement.ownerDocument
  const body = within(ownerDoc.body)

  const previewTrigger = await waitFor(
    () => {
      const trigger = canvasElement.querySelector<HTMLInputElement>(
        'input[readonly][type="button"]',
      )
      if (!trigger) throw new Error('preview trigger not found')
      return trigger
    },
    { timeout: 5000 },
  )
  await user.click(previewTrigger)
  const popup = await waitFor(() => {
    const found = findPopoverPopup(ownerDoc)
    if (!found) throw new Error('popover popup is not open')
    return found
  })
  await waitForFocusWithin(popup)

  return { ownerDoc, body, user }
}

/**
 * Open the first object-preview popover trigger and focus the description
 * input inside it. Common starting point for cursor-jump reproductions.
 */
export async function openItemPopoverAndFocusDescription(
  canvasElement: HTMLElement,
  user: UserEvent,
) {
  const { ownerDoc, body } = await openItemPopover(canvasElement, user)
  const input = (await waitFor(() =>
    body.getByLabelText('Description'),
  )) as HTMLInputElement
  input.focus()
  return { ownerDoc, body, user, input }
}

/** The currently open form-popover popup, or null. */
export function findPopoverPopup(ownerDoc: Document) {
  return ownerDoc.body.querySelector('[role="dialog"]')
}

/**
 * Locate the contenteditable belonging to a richtext field that is rendered
 * inside the currently open popover popup.
 */
export function findRichTextEditorInPopup(ownerDoc: Document) {
  const popup = findPopoverPopup(ownerDoc)
  if (!popup) throw new Error('popover popup is not open')
  return waitFor(() => {
    const el = popup.querySelector<HTMLElement>(
      '[data-field-type="richtext"] [contenteditable="true"]',
    )
    if (!el) throw new Error('richtext editor inside popup not found')
    return el
  })
}

/**
 * The visible TipTap bubble-menu toolbar in the document, if any. The plugin
 * keeps the menu's element mounted with `visibility: hidden` while it should
 * not show, so we filter on computed visibility.
 */
export function findVisibleBubbleToolbar(ownerDoc: Document) {
  const candidates = ownerDoc.body.querySelectorAll<HTMLElement>(
    '[aria-label="Text formatting"]',
  )
  for (const t of candidates) {
    if (getComputedStyle(t).visibility !== 'hidden') return t
  }
  return null
}
