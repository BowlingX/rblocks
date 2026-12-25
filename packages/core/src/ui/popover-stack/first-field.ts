const FIELD =
  ':is(input, select, textarea, button, [contenteditable], [tabindex]):not(:disabled, [type="hidden"], [tabindex="-1"])'

/** Buttons beside a label's text, such as the one that explains the field. */
const LABEL_BUTTON = 'label button:not([role])'

/** The element that takes focus when a page opens: the first in the panel's body. */
export function firstField(page: HTMLElement) {
  const body = page.querySelector('[data-panel]') ?? page
  return [...body.querySelectorAll<HTMLElement>(FIELD)].find(
    (field) => !field.matches(LABEL_BUTTON),
  )
}
