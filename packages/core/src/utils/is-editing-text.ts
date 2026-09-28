export function isEditingText(doc: Document = document) {
  const el = doc.activeElement
  if (!el) return false
  return (
    el.tagName === 'INPUT' ||
    el.tagName === 'TEXTAREA' ||
    el.closest('[contenteditable="true"]') != null
  )
}

const typeaheadWidgets =
  '[role="tree"],[role="menu"],[role="menubar"],[role="listbox"],[role="grid"],[role="dialog"],[role="alertdialog"]'

/** Whether focus sits in a widget that reads letter keys itself (typeahead) or in a dialog. */
export function isTypeaheadFocus(doc: Document = document) {
  return doc.activeElement?.closest(typeaheadWidgets) != null
}
