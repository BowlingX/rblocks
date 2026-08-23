export function isEditingText(doc: Document = document) {
  const el = doc.activeElement
  if (!el) return false
  return (
    el.tagName === 'INPUT' ||
    el.tagName === 'TEXTAREA' ||
    el.closest('[contenteditable="true"]') != null
  )
}
