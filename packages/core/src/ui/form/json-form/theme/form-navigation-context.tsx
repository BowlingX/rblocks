import {
  type ReactNode,
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
} from 'react'

interface ContainerHandlers {
  expand: () => void
  isExpanded: () => boolean
  /**
   * Bring a descendant field into view (e.g. scroll a virtualized list)
   * so its sub-containers can mount before the walker descends further.
   */
  scrollToField?: (fieldId: string) => Promise<void> | void
}

const NATIVELY_FOCUSABLE_TAGS = new Set([
  'INPUT',
  'SELECT',
  'TEXTAREA',
  'BUTTON',
])

// Native form controls accept `.focus()` even when their tabIndex is -1
// (e.g. Base UI managing tabindex on a hidden field's trigger).
function isProgrammaticallyFocusable(el: HTMLElement) {
  return el.tabIndex >= 0 || NATIVELY_FOCUSABLE_TAGS.has(el.tagName)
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
  // Multiple handlers per prefix: an ArrayFieldTemplate at depth ≥ 2 may
  // contribute `scrollToField` while its wrapping popover contributes
  // `expand`/`isExpanded` on the same path.
  const containersRef = useRef<Map<string, ContainerHandlers[]>>(new Map())

  const registerContainer = useCallback(
    (pathPrefix: string, handlers: ContainerHandlers) => {
      const list = containersRef.current.get(pathPrefix) ?? []
      list.push(handlers)
      containersRef.current.set(pathPrefix, list)
      return () => {
        const current = containersRef.current.get(pathPrefix)
        if (!current) return
        const index = current.indexOf(handlers)
        if (index !== -1) current.splice(index, 1)
        if (current.length === 0) containersRef.current.delete(pathPrefix)
      }
    },
    [],
  )

  const navigateToField = useCallback((fieldId: string) => {
    const isStrictAncestorPath = (prefix: string) => {
      if (fieldId === prefix || !fieldId.startsWith(`${prefix}_`)) return false
      // RJSF widget IDs use a doubled underscore (e.g. `__anyof_select`) for
      // siblings of the field, not children — don't expand for those.
      return fieldId.charAt(prefix.length + 1) !== '_'
    }

    const findShallowestClosedContainer = () => {
      let shallowest: { prefix: string; handlers: ContainerHandlers } | null =
        null
      let shallowestDepth = Number.POSITIVE_INFINITY

      for (const [prefix, handlersList] of containersRef.current) {
        if (!isStrictAncestorPath(prefix)) continue
        const depth = prefix.split('_').length
        if (depth >= shallowestDepth) continue

        for (const handlers of handlersList) {
          if (handlers.isExpanded()) continue
          shallowestDepth = depth
          shallowest = { prefix, handlers }
          break
        }
      }

      return shallowest
    }

    const nextFrame = () =>
      new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))

    const scrollAncestors = async () => {
      const tasks: Promise<void>[] = []
      for (const [prefix, handlersList] of containersRef.current) {
        if (!isStrictAncestorPath(prefix)) continue
        for (const handlers of handlersList) {
          if (!handlers.scrollToField) continue
          const result = handlers.scrollToField(fieldId)
          if (result) tasks.push(result)
        }
      }
      if (tasks.length > 0) await Promise.all(tasks)
      await nextFrame()
    }

    const expandContainersAndFocus = async () => {
      const maxIterations = 20
      let iterations = 0

      while (iterations < maxIterations) {
        // oxlint-disable-next-line no-await-in-loop
        await scrollAncestors()

        const container = findShallowestClosedContainer()
        if (!container) break

        container.handlers.expand()
        iterations++

        // Let newly-revealed sub-containers mount and register.
        // oxlint-disable-next-line no-await-in-loop
        await nextFrame()
      }

      await scrollAncestors()
      await nextFrame()

      const element = document.querySelector(`#${fieldId}`)
      if (element) {
        element.scrollIntoView({ behavior: 'smooth', block: 'center' })
        if (element instanceof HTMLElement) {
          const focusable = isProgrammaticallyFocusable(element)
            ? element
            : element.querySelector<HTMLElement>(
                'input, select, textarea, button, [contenteditable], [tabindex]:not([tabindex="-1"])',
              )

          focusable?.focus()
        }
      }
    }

    return expandContainersAndFocus()
  }, [])

  const value = useMemo(
    () => ({ navigateToField, registerContainer }),
    [navigateToField, registerContainer],
  )

  return (
    <FormNavigationContext.Provider value={value}>
      {children}
    </FormNavigationContext.Provider>
  )
}

export function useFormNavigation() {
  const context = useContext(FormNavigationContext)
  if (!context) {
    throw new Error(
      'useFormNavigation must be used within a FormNavigationProvider',
    )
  }
  return context
}

export function useFormNavigationOptional() {
  return useContext(FormNavigationContext)
}
