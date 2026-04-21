import {
  type ReactNode,
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
} from 'react'

interface ContainerHandlers {
  /** Expand/open this container */
  expand: () => void
  /** Check if this container is currently expanded/open */
  isExpanded: () => boolean
}

interface FormNavigationContextValue {
  /** Navigate to a field, expanding any containers along the path */
  navigateToField: (fieldId: string) => void
  /** Register a container (collapsible/popover) that can be expanded */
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
  // Map of pathPrefix -> handlers
  const containersRef = useRef<Map<string, ContainerHandlers>>(new Map())

  const registerContainer = useCallback(
    (pathPrefix: string, handlers: ContainerHandlers) => {
      containersRef.current.set(pathPrefix, handlers)
      return () => {
        containersRef.current.delete(pathPrefix)
      }
    },
    [],
  )

  const navigateToField = useCallback((fieldId: string) => {
    // Helper to find the shallowest closed container that is an ancestor of the field
    const findShallowestClosedContainer = () => {
      let shallowest: { prefix: string; handlers: ContainerHandlers } | null =
        null
      let shallowestDepth = Number.POSITIVE_INFINITY

      for (const [prefix, handlers] of containersRef.current) {
        // Check if this container's path is a prefix of the target field
        // e.g., "root_foo" is a prefix of "root_foo_bar_baz"
        const isPrefix = fieldId.startsWith(prefix) && fieldId !== prefix
        const isExpanded = handlers.isExpanded()

        if (isPrefix && !isExpanded) {
          const depth = prefix.split('_').length
          if (depth < shallowestDepth) {
            shallowestDepth = depth
            shallowest = { prefix, handlers }
          }
        }
      }

      return shallowest
    }

    // Expand containers one by one, waiting for children to mount
    const expandContainersAndFocus = async () => {
      const maxIterations = 20 // Safety limit to prevent infinite loops
      let iterations = 0

      // Keep expanding until no more closed containers are found
      while (iterations < maxIterations) {
        const container = findShallowestClosedContainer()
        if (!container) {
          break
        }

        container.handlers.expand()
        iterations++

        // Wait for React to render and child containers to mount/register
        // oxlint-disable-next-line no-await-in-loop
        await new Promise((resolve) => requestAnimationFrame(resolve))
      }

      // All containers expanded, now focus the field
      await new Promise((resolve) => requestAnimationFrame(resolve))

      const element = document.querySelector(`#${fieldId}`)
      if (element) {
        element.scrollIntoView({ behavior: 'smooth', block: 'center' })
        // Focus the element if it's focusable, or find a focusable child
        if (element instanceof HTMLElement) {
          const focusable =
            element.tabIndex >= 0
              ? element
              : element.querySelector<HTMLElement>(
                  'input, select, textarea, button, [contenteditable], [tabindex]:not([tabindex="-1"])',
                )

          if (focusable instanceof HTMLButtonElement) {
            focusable.click()
            return
          }

          focusable?.focus()
        }
      }
    }

    void expandContainersAndFocus()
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
