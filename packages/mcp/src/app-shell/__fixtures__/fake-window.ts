interface Posted {
  data: unknown
  origin: string
}

type Listener = (event: unknown) => void

interface Listeners {
  add: (type: string, listener: Listener) => void
  dispatch: (type: string, event: unknown) => void
}

function listeners(): Listeners {
  const byType = new Map<string, Listener[]>()
  return {
    add: (type, listener) => {
      byType.set(type, [...(byType.get(type) ?? []), listener])
    },
    dispatch: (type, event) => {
      for (const listener of byType.get(type) ?? []) listener(event)
    },
  }
}

export interface FakeWindow {
  posted: Posted[]
  timers: { id: number; fn: () => void; ms: number }[]
  cleared: number[]
  parent: FakeWindow
  addEventListener: Listeners['add']
  dispatch: Listeners['dispatch']
  postMessage: (data: unknown, origin: string) => void
  setTimeout: (fn: () => void, ms: number) => number
  clearTimeout: (id: number) => void
  fire: (id: number) => void
}

export function fakeWindow(): FakeWindow {
  const bus = listeners()
  const win: FakeWindow = {
    posted: [],
    timers: [],
    cleared: [],
    parent: null as unknown as FakeWindow,
    addEventListener: bus.add,
    dispatch: bus.dispatch,
    postMessage: (data, origin) => {
      win.posted.push({ data, origin })
    },
    setTimeout: (fn, ms) => {
      const id = win.timers.length + 1
      win.timers.push({ id, fn, ms })
      return id
    },
    clearTimeout: (id) => {
      win.cleared.push(id)
    },
    fire: (id) => {
      win.timers.find((timer) => timer.id === id)?.fn()
    },
  }
  win.parent = win
  return win
}

export interface FakeElement {
  tagName: string
  className: string
  textContent: string
  src: string
  children: FakeElement[]
  contentWindow: FakeWindow
  clientWidth: number
  scrollHeight: number
  style: { height: string }
  setAttribute: (name: string, value: string) => void
  append: (...nodes: FakeElement[]) => void
  replaceChildren: (...nodes: FakeElement[]) => void
  remove: () => void
  addEventListener: Listeners['add']
  dispatch: Listeners['dispatch']
  click: () => void
  query: (className: string) => FakeElement | undefined
}

const parents = new WeakMap<FakeElement, FakeElement>()

function queryIn(nodes: FakeElement[], className: string) {
  let found: FakeElement | undefined
  for (const child of nodes) {
    found = child.className === className ? child : child.query(className)
    if (found) break
  }
  return found
}

export function fakeElement(tagName: string): FakeElement {
  const bus = listeners()
  const node: FakeElement = {
    tagName,
    className: '',
    textContent: '',
    src: '',
    children: [],
    contentWindow:
      tagName === 'iframe' ? fakeWindow() : (null as unknown as FakeWindow),
    clientWidth: 600,
    scrollHeight: 120,
    style: { height: '' },
    setAttribute: () => {},
    append: (...nodes) => {
      for (const child of nodes) {
        child.remove()
        node.children.push(child)
        parents.set(child, node)
      }
    },
    replaceChildren: (...nodes) => {
      node.children.length = 0
      node.append(...nodes)
    },
    remove: () => {
      const owner = parents.get(node)
      if (!owner) return
      owner.children.splice(owner.children.indexOf(node), 1)
      parents.delete(node)
    },
    addEventListener: bus.add,
    dispatch: bus.dispatch,
    click: () => bus.dispatch('click', {}),
    query: (className) => queryIn(node.children, className),
  }
  return node
}

export interface FakeDocument {
  body: FakeElement
  createElement: (tagName: string) => FakeElement
  addEventListener: Listeners['add']
  dispatch: Listeners['dispatch']
}

export function fakeDocument(): FakeDocument {
  const bus = listeners()
  return {
    body: fakeElement('body'),
    createElement: fakeElement,
    addEventListener: bus.add,
    dispatch: bus.dispatch,
  }
}

export function fakeEnv() {
  const parent = fakeWindow()
  const self = fakeWindow()
  self.parent = parent
  return { self, parent, document: fakeDocument() }
}
