const SITE_DIRECTION = 'siteDirection'

/** The direction of the site that serves the app; undefined for left to right, the browser's own. */
export function siteDirection() {
  const { documentElement, body } = document
  const direction =
    documentElement.dataset[SITE_DIRECTION] ?? getComputedStyle(body).direction
  return direction === 'rtl' ? ('rtl' as const) : undefined
}

/** Sets the app's language and direction on the document and keeps the site's for its frames. Returns a function that takes them back. */
export function setAppLanguage({ lang, dir }: { lang: string; dir: string }) {
  const root = document.documentElement
  const site = { lang: root.lang, dir: root.dir }
  root.dataset[SITE_DIRECTION] = siteDirection() ?? 'ltr'
  Object.assign(root, { lang, dir })
  return () => {
    Object.assign(root, site)
    delete root.dataset[SITE_DIRECTION]
  }
}
