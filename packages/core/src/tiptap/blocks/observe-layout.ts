/** Calls back as the text's size or the style of anything in it changes, such as a column's width in a preview. */
export function observeLayout(text: Element, onChange: () => void) {
  const sizes = new ResizeObserver(onChange)
  sizes.observe(text)
  const styles = new MutationObserver(onChange)
  styles.observe(text, {
    subtree: true,
    attributes: true,
    attributeFilter: ['style'],
  })
  return () => {
    sizes.disconnect()
    styles.disconnect()
  }
}
