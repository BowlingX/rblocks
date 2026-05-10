import {
  type ReactNode,
  type RefObject,
  createContext,
  useContext,
  useMemo,
} from 'react'

/** Popup DOM element when rendering inside any popover popup, else null. */
const PopupElementContext = createContext<HTMLElement | null>(null)

/**
 * Returns the popup element when the caller is rendered inside a popover
 * popup. Useful for portalling things (e.g. richtext bubble menus) into the
 * popup so they don't count as outside-press for Base UI's dismiss logic.
 */
export function useFormPopupElement() {
  return useContext(PopupElementContext)
}

/** True when the caller is rendered inside any popover popup. */
function useInsideFormPopover() {
  return useContext(PopupElementContext) !== null
}

interface PopupElementProviderProps {
  element: HTMLElement | null
  children: ReactNode
}

/** Provider used by `<Popover>` to expose its popup element to descendants. */
export function PopupElementProvider({
  element,
  children,
}: PopupElementProviderProps) {
  return <PopupElementContext value={element}>{children}</PopupElementContext>
}

interface FormAnchorContextValue {
  /** Ref to the form's container element used to compute popover x/width. */
  formRef: RefObject<HTMLElement | null>
  /** Side the popup should appear on relative to the anchor. */
  position: 'left' | 'bottom'
}

const FormAnchorContext = createContext<FormAnchorContextValue | null>(null)

/**
 * Per-trigger popovers in the form read this context to position their
 * popup against the form's bounds (e.g. flying out to the side of the
 * inspector sidebar) instead of against the trigger element. Prefer the
 * `useFormAnchorPositioner` hook below for the public API.
 */
function useFormAnchor() {
  return useContext(FormAnchorContext)
}

interface FormAnchorProviderProps {
  formRef: RefObject<HTMLElement | null>
  position?: 'left' | 'bottom'
  children: ReactNode
}

export function FormAnchorProvider({
  formRef,
  position = 'left',
  children,
}: FormAnchorProviderProps) {
  const value = useMemo<FormAnchorContextValue>(
    () => ({ formRef, position }),
    [formRef, position],
  )
  return <FormAnchorContext value={value}>{children}</FormAnchorContext>
}

interface FormAnchorPositionerProps {
  side: 'left' | 'bottom'
  sideOffset: number
  anchor: { getBoundingClientRect: () => DOMRect }
  collisionAvoidance: { side: 'flip'; align: 'shift' }
}

/**
 * Returns `positionerProps` that anchor a popover against the form's bounds
 * at the trigger's vertical position — so the popup flies out the side of
 * the form column instead of next to the trigger. Returns `undefined` when
 * outside a `<FormAnchorProvider>` or when already nested inside another
 * form popover (those should anchor to their trigger normally).
 */
export function useFormAnchorPositioner(
  triggerRef: RefObject<HTMLElement | null>,
): FormAnchorPositionerProps | undefined {
  const insidePopup = useInsideFormPopover()
  const formAnchor = useFormAnchor()
  const effectiveFormAnchor = insidePopup ? null : formAnchor

  return useMemo(() => {
    if (!effectiveFormAnchor) return
    const { formRef, position } = effectiveFormAnchor
    return {
      side: position,
      sideOffset: 16,
      anchor: {
        getBoundingClientRect() {
          const formRect = formRef.current?.getBoundingClientRect()
          const triggerRect = triggerRef.current?.getBoundingClientRect()
          if (!formRect || !triggerRect) return new DOMRect()
          return new DOMRect(
            formRect.x,
            triggerRect.y,
            formRect.width,
            triggerRect.height,
          )
        },
      },
      collisionAvoidance: { side: 'flip', align: 'shift' },
    }
  }, [effectiveFormAnchor, triggerRef])
}
