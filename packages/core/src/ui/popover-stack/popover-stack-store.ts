import { createStore } from 'zustand'

export type PagePosition = 'below' | 'current' | 'above'

/** Id of the page a stack opens with. */
export const FIRST_PAGE = 'first'

export interface OpenPage {
  /** Id of the page it is rendered in. */
  from: string
  onBack: () => void
}

/** Which page of a stack shows and on which side the others wait. */
export function createPopoverStackStore() {
  const pages = new Map<string, OpenPage>()
  const positions = createStore<ReadonlyMap<string, PagePosition>>(
    () => new Map([[FIRST_PAGE, 'current']]),
  )
  let holds = 0
  let led = false

  /** The ids of a page and of those below it. */
  const trailOf = (id: string) => {
    const trail = new Set<string>()
    for (let at: string | undefined = id; at; at = pages.get(at)?.from) {
      trail.add(at)
    }
    return trail
  }

  const topPage = () =>
    [...pages.keys()].reduce(
      (top, id) => (trailOf(id).size >= trailOf(top).size ? id : top),
      FIRST_PAGE,
    )

  const settle = (byNavigation: boolean) => {
    if (holds > 0) return
    const current = topPage()
    const before = positions.getState()
    const leaving = before.get(current) === 'below' ? 'above' : 'below'
    const next = new Map<string, PagePosition>()
    for (const [id, position] of before) {
      next.set(id, position === 'current' ? leaving : position)
    }
    for (const id of [FIRST_PAGE, ...pages.keys()]) next.set(id, 'below')
    next.set(current, 'current')
    led = byNavigation
    positions.setState(next, true)
  }

  return {
    positions,
    isOpen: (id: string) => pages.has(id),
    open: (id: string, page: OpenPage) => {
      pages.set(id, page)
      settle(false)
    },
    /** Closes a page and those on top of it. */
    close: (id: string) => {
      const closing = [...pages.keys()].filter((page) => trailOf(page).has(id))
      for (const page of closing) pages.delete(page)
      if (closing.length > 0) settle(false)
    },
    /** Drops a page that left, so that it slides in again the next time. */
    forget: (id: string) => {
      if (id === FIRST_PAGE) return
      const next = new Map(positions.getState())
      next.delete(id)
      positions.setState(next, true)
    },
    /** Goes back from the page that shows; false on the first page. */
    back: () => {
      const page = pages.get(topPage())
      page?.onBack()
      return page !== undefined
    },
    /** Goes back from every page that doesn't lead to the page `id`. */
    backTo: (id: string) => {
      const trail = trailOf(id)
      for (const [page, { onBack }] of pages) {
        if (!trail.has(page)) onBack()
      }
    },
    /**
     * Keeps the page that shows until the returned function runs, so that
     * several pages open and close in one move. The page showing after it
     * leaves focus to the caller.
     */
    hold: () => {
      holds += 1
      return () => {
        holds -= 1
        settle(true)
      }
    },
    isHeld: () => holds > 0,
    /** Whether the page that shows came with the end of a `hold`. */
    isLed: () => led,
  }
}

export type PopoverStackStore = ReturnType<typeof createPopoverStackStore>
