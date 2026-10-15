import { type ReactNode, createContext, use, useMemo } from 'react'

interface ContainerHandlers {
  expand: () => void
  isExpanded: () => boolean
  /**
   * Bring a descendant field into view (e.g. scroll a virtualized list)
   * so its sub-containers can mount before the walker descends further.
   */
  scrollToField?: (fieldId: string) => Promise<void> | void
}

type ContainerMap = Map<string, ContainerHandlers[]>

const NATIVELY_FOCUSABLE_TAGS = new Set([
  'INPUT',
  'SELECT',
  'TEXTAREA',
  'BUTTON',
])

const FOCUSABLE_DESCENDANT =
  'input, select, textarea, button, [contenteditable], [tabindex]:not([tabindex="-1"])'

const MAX_EXPAND_ITERATIONS = 20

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

function focusField(fieldId: string) {
  const element = document.querySelector(`#${CSS.escape(fieldId)}`)
  element?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  if (element instanceof HTMLElement) focusTarget(element)?.focus()
}

function isStrictAncestorPath(fieldId: string, prefix: string) {
  if (fieldId === prefix || !fieldId.startsWith(`${prefix}_`)) return false
  // RJSF widget IDs use a doubled underscore (e.g. `__anyof_select`) for
  // siblings of the field, not children; don't expand for those.
  return fieldId.charAt(prefix.length + 1) !== '_'
}

function ancestorContainers(containers: ContainerMap, fieldId: string) {
  return [...containers].filter(([prefix]) =>
    isStrictAncestorPath(fieldId, prefix),
  )
}

function findShallowestClosedContainer(
  containers: ContainerMap,
  fieldId: string,
) {
  let shallowest: ContainerHandlers | undefined
  let shallowestDepth = Number.POSITIVE_INFINITY
  const ancestors = ancestorContainers(containers, fieldId)
  for (const [prefix, handlersList] of ancestors) {
    const depth = prefix.split('_').length
    if (depth >= shallowestDepth) continue
    const closed = handlersList.find((handlers) => !handlers.isExpanded())
    if (!closed) continue
    shallowestDepth = depth
    shallowest = closed
  }
  return shallowest
}

const nextFrame = () =>
  new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))

async function scrollAncestors(containers: ContainerMap, fieldId: string) {
  const tasks = ancestorContainers(containers, fieldId)
    .flatMap(([, handlersList]) =>
      handlersList.map((handlers) => handlers.scrollToField?.(fieldId)),
    )
    .filter(Boolean)
  if (tasks.length > 0) await Promise.all(tasks)
  await nextFrame()
}

async function expandAncestors(
  containers: ContainerMap,
  fieldId: string,
  remaining: number,
) {
  if (remaining === 0) return
  await scrollAncestors(containers, fieldId)
  const container = findShallowestClosedContainer(containers, fieldId)
  if (!container) return
  container.expand()
  // Let newly-revealed sub-containers mount and register.
  await nextFrame()
  await expandAncestors(containers, fieldId, remaining - 1)
}

async function expandContainersAndFocus(
  containers: ContainerMap,
  fieldId: string,
) {
  await expandAncestors(containers, fieldId, MAX_EXPAND_ITERATIONS)
  await scrollAncestors(containers, fieldId)
  await nextFrame()
  focusField(fieldId)
}

function createFormNavigation() {
  // Multiple handlers per prefix: an ArrayFieldTemplate at depth ≥ 2 may
  // contribute `scrollToField` while its wrapping popover contributes
  // `expand`/`isExpanded` on the same path.
  const containers: ContainerMap = new Map()
  return {
    navigateToField: (fieldId: string) =>
      expandContainersAndFocus(containers, fieldId),
    registerContainer: (pathPrefix: string, handlers: ContainerHandlers) => {
      const list = containers.get(pathPrefix) ?? []
      list.push(handlers)
      containers.set(pathPrefix, list)
      return () => {
        const current = containers.get(pathPrefix)
        if (!current) return
        const index = current.indexOf(handlers)
        if (index !== -1) current.splice(index, 1)
        if (current.length === 0) containers.delete(pathPrefix)
      }
    },
  }
}

interface FormNavigationContextValue {
  /** Resolves once focus has moved, so callers can chain a follow-up. */
  navigateToField: (fieldId: string) => Promise<void>
  registerContainer: (
    pathPrefix: string,
    handlers: ContainerHandlers,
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

export function useFormNavigation() {
  const context = use(FormNavigationContext)
  if (!context) {
    throw new Error(
      'useFormNavigation must be used within a FormNavigationProvider',
    )
  }
  return context
}

export function useFormNavigationOptional() {
  return use(FormNavigationContext)
}
