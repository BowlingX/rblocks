/**
 * A story `beforeEach` that adds a `<style data-testid="parent-style">` with
 * `css` to this document's head and `bodyClass` to its body, and restores both
 * afterwards.
 */
export function withParentStyle(css: string, bodyClass?: string) {
  return () => {
    const { className } = document.body
    const style = document.createElement('style')
    style.dataset['testid'] = 'parent-style'
    style.textContent = css
    document.head.append(style)
    if (bodyClass) document.body.classList.add(bodyClass)
    return () => {
      style.remove()
      document.body.className = className
    }
  }
}
