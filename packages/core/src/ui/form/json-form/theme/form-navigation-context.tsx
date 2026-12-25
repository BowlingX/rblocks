import {
  type ReactNode,
  createContext,
  use,
  useEffectEvent,
  useLayoutEffect,
  useMemo,
} from 'react'

import { pageAround } from '#ui/popover-stack'

interface ContainerHandlers {
  expand: () => void
  /** True once the fields inside are mounted. */
  isExpanded: () => boolean
  /** Closes a popover that covers the fields around it. */
  collapse?: () => void
  /** Keeps what shows until the returned function runs, so that several pages open in one move. */
  hold?: () => () => void
  /**
   * Bring a descendant field into view (e.g. scroll a virtualized list)
   * so its sub-containers can mount before the walker descends further.
   */
  scrollToField?: (fieldId: string) => Promise<void> | void
}

/** Containers by the path of their fields; each entry reads the handlers of its latest render. */
type ContainerMap = Map<string, (() => ContainerHandlers)[]>

const NATIVELY_FOCUSABLE_TAGS = new Set([
  'INPUT',
  'SELECT',
  'TEXTAREA',
  'BUTTON',
])

const FOCUSABLE_DESCENDANT =
  'input, select, textarea, button, [contenteditable], [tabindex]:not([tabindex="-1"])'

/** Bounds the wait for heavy content to mount. */
const EXPAND_MS = 10_000

/** What a field gets to appear once nothing around it is closed; some errors have no field. */
const MISSING_MS = 500

// Native form controls accept `.focus()` even when their tabIndex is -1
// (e.g. Base UI managing tabindex on a hidden field's trigger).
function isProgrammaticallyFocusable(el: HTMLElement) {
  return el.tabIndex >= 0 || NATIVELY_FOCUSABLE_TAGS.has(el.tagName)
}

function focusTarget(element: HTMLElement) {
  return isProgrammaticallyFocusable(element)
    ? element
    : element.querySelector<HTMLElement>(FOCUSABLE_DESCENDANT)
}

const fieldElement = (fieldId: string) =>
  document.querySelector<HTMLElement>(`#${CSS.escape(fieldId)}`)

function focusField(fieldId: string) {
  const element = fieldElement(fieldId)
  if (!element) return
  element.scrollIntoView({ behavior: 'smooth', block: 'center' })
  focusTarget(element)?.focus({ preventScroll: true })
}

function isStrictAncestorPath(fieldId: string, prefix: string) {
  if (fieldId === prefix || !fieldId.startsWith(`${prefix}_`)) return false
  // RJSF widget IDs use a doubled underscore (e.g. `__anyof_select`) for
  // siblings of the field, not children; don't expand for those.
  return fieldId.charAt(prefix.length + 1) !== '_'
}

function ancestorContainers(containers: ContainerMap, fieldId: string) {
  return [...containers]
    .filter(([prefix]) => isStrictAncestorPath(fieldId, prefix))
    .map(([prefix, entries]) => ({
      depth: prefix.split('_').length,
      handlers: entries.map((read) => read()),
    }))
}

function findShallowestClosedContainer(
  containers: ContainerMap,
  fieldId: string,
) {
  let shallowest: ContainerHandlers | undefined
  let shallowestDepth = Number.POSITIVE_INFINITY
  for (const { depth, handlers } of ancestorContainers(containers, fieldId)) {
    if (depth >= shallowestDepth) continue
    const closed = handlers.find((container) => !container.isExpanded())
    if (!closed) continue
    shallowestDepth = depth
    shallowest = closed
  }
  return shallowest
}

const nextFrame = () =>
  new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))

async function scrollAncestors(containers: ContainerMap, fieldId: string) {
  await Promise.all(
    ancestorContainers(containers, fieldId).flatMap(({ handlers }) =>
      handlers.map((container) => container.scrollToField?.(fieldId)),
    ),
  )
  await nextFrame()
}

type Release = () => void

interface Expansion {
  releases: Release[]
  deadline: number
  missingSince?: number | undefined
}

/** Whether a field is still to come: nothing around it is closed, and it had little time to appear. */
function mayAppear(fieldId: string, expansion: Expansion) {
  if (fieldElement(fieldId)) return false
  const now = performance.now()
  expansion.missingSince ??= now
  return now - expansion.missingSince < MISSING_MS
}

async function expandAncestors(
  containers: ContainerMap,
  fieldId: string,
  expansion: Expansion,
) {
  await scrollAncestors(containers, fieldId)
  const container = findShallowestClosedContainer(containers, fieldId)
  if (!container && !mayAppear(fieldId, expansion)) return
  if (performance.now() > expansion.deadline) return
  if (container) {
    expansion.missingSince = undefined
    if (container.hold) expansion.releases.push(container.hold())
    container.expand()
  }
  await nextFrame()
  await expandAncestors(containers, fieldId, expansion)
}

/** Closes what covers a field: the pages on top of its own, and the popovers that don't lead to it. */
function uncover(
  containers: ContainerMap,
  fieldId: string,
  releases: Release[],
) {
  const element = fieldElement(fieldId)
  const page = element && pageAround(element)
  if (page) {
    releases.push(page.hold())
    page.show()
  }
  for (const [prefix, entries] of containers) {
    if (isStrictAncestorPath(fieldId, prefix)) continue
    for (const read of entries) {
      const { collapse, isExpanded } = read()
      if (isExpanded()) collapse?.()
    }
  }
}

async function navigate(
  containers: ContainerMap,
  fieldId: string,
  continueTo?: () => string | undefined,
) {
  const releases: Release[] = []
  const expand = (target: string) =>
    expandAncestors(containers, target, {
      releases,
      deadline: performance.now() + EXPAND_MS,
    })
  let target = fieldId
  try {
    await expand(target)
    const next = continueTo?.()
    if (next) {
      target = next
      await expand(target)
    }
    uncover(containers, target, releases)
    await nextFrame()
  } finally {
    for (const release of releases) release()
  }
  await nextFrame()
  focusField(target)
}

function createFormNavigation() {
  // Multiple handlers per prefix: an ArrayFieldTemplate at depth ≥ 2 may
  // contribute `scrollToField` while its wrapping popover contributes
  // `expand`/`isExpanded` on the same path.
  const containers: ContainerMap = new Map()
  return {
    navigateToField: (fieldId: string, continueTo?: () => string | undefined) =>
      navigate(containers, fieldId, continueTo),
    registerContainer: (pathPrefix: string, read: () => ContainerHandlers) => {
      const list = containers.get(pathPrefix) ?? []
      list.push(read)
      containers.set(pathPrefix, list)
      return () => {
        const current = containers.get(pathPrefix)
        if (!current) return
        const index = current.indexOf(read)
        if (index !== -1) current.splice(index, 1)
        if (current.length === 0) containers.delete(pathPrefix)
      }
    },
  }
}

interface FormNavigationContextValue {
  /**
   * Opens what is closed around a field, closes the pages that don't lead to
   * it and focuses it. `continueTo` is asked once the field is there and may
   * name another one to go on to in the same move.
   */
  navigateToField: (
    fieldId: string,
    continueTo?: () => string | undefined,
  ) => Promise<void>
  registerContainer: (
    pathPrefix: string,
    read: () => ContainerHandlers,
  ) => () => void
}

const FormNavigationContext = createContext<FormNavigationContextValue | null>(
  null,
)

interface FormNavigationProviderProps {
  children: ReactNode
}

export function FormNavigationProvider({
  children,
}: FormNavigationProviderProps) {
  const value = useMemo(() => createFormNavigation(), [])
  return <FormNavigationContext value={value}>{children}</FormNavigationContext>
}

export function useFormNavigationOptional() {
  return use(FormNavigationContext)
}

/** Lets the form's navigation open the container around the fields below `pathPrefix`. */
export function useFormContainer(
  pathPrefix: string,
  handlers: ContainerHandlers,
) {
  const navigation = useFormNavigationOptional()
  const readHandlers = useEffectEvent(() => handlers)
  useLayoutEffect(
    () => navigation?.registerContainer(pathPrefix, () => readHandlers()),
    [navigation, pathPrefix],
  )
}
