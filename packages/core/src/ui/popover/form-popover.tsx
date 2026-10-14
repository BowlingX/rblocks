import {
  type ReactNode,
  type RefObject,
  createContext,
  use,
  useEffect,
  useMemo,
  useState,
} from 'react'

/** Popup DOM element when rendering inside any popover popup, else null. */
const PopupElementContext = createContext<HTMLElement | null>(null)

/**
 * Returns the popup element when the caller is rendered inside a popover
 * popup. Useful for portalling things (e.g. richtext bubble menus) into the
 * popup so they don't count as outside-press for Base UI's dismiss logic.
 */
export function useFormPopupElement() {
  return use(PopupElementContext)
}

/** True when the caller is rendered inside any popover popup. */
function useInsideFormPopover() {
  return use(PopupElementContext) !== null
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
  /** False while the form leaves no room beside it for a side popup. */
  roomBeside: boolean
}

const SIDE_POPUP_ROOM = 16 * 16 + 16 + 5

function useRoomBeside(
  formRef: RefObject<HTMLElement | null>,
  position: 'left' | 'bottom',
) {
  const [roomBeside, setRoomBeside] = useState(true)
  useEffect(() => {
    const form = formRef.current
    if (!form || position !== 'left') return
    const view = form.ownerDocument.defaultView ?? window
    const measure = () => {
      const { left, right } = form.getBoundingClientRect()
      setRoomBeside(
        left >= SIDE_POPUP_ROOM || view.innerWidth - right >= SIDE_POPUP_ROOM,
      )
    }
    const observer = new ResizeObserver(measure)
    observer.observe(form)
    const controller = new AbortController()
    view.addEventListener('resize', measure, { signal: controller.signal })
    return () => {
      observer.disconnect()
      controller.abort()
    }
  }, [formRef, position])
  return roomBeside
}

const FormAnchorContext = createContext<FormAnchorContextValue | null>(null)

/**
 * Per-trigger popovers in the form read this context to position their
 * popup against the form's bounds (e.g. flying out to the side of the
 * inspector sidebar) instead of against the trigger element. Prefer the
 * `useFormAnchorPositioner` hook below for the public API.
 */
function useFormAnchor() {
  return use(FormAnchorContext)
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
  const roomBeside = useRoomBeside(formRef, position)
  const value = useMemo<FormAnchorContextValue>(
    () => ({ formRef, position, roomBeside }),
    [formRef, position, roomBeside],
  )
  return <FormAnchorContext value={value}>{children}</FormAnchorContext>
}

interface FormAnchorPositionerProps {
  side: 'left' | 'bottom'
  sideOffset: number
  anchor: { getBoundingClientRect: () => DOMRect }
  collisionAvoidance: { side: 'flip'; align: 'shift' }
}

/** Below or above the trigger only, so a long popup scrolls within the available height instead of flipping aside. */
const TRIGGER_POSITIONER = {
  collisionAvoidance: { side: 'flip', fallbackAxisSide: 'none' },
} as const

/**
 * Returns `positionerProps` that anchor a popover against the form's bounds
 * at the trigger's vertical position, so the popup flies out the side of
 * the form column instead of next to the trigger. Outside a
 * `<FormAnchorProvider>`, nested inside another form popover, or while the
 * form leaves no room beside it, the popover anchors to its trigger.
 */
export function useFormAnchorPositioner(
  triggerRef: RefObject<HTMLElement | null>,
) {
  const insidePopup = useInsideFormPopover()
  const formAnchor = useFormAnchor()
  const effectiveFormAnchor =
    insidePopup || !formAnchor?.roomBeside ? null : formAnchor

  return useMemo((): FormAnchorPositionerProps | typeof TRIGGER_POSITIONER => {
    if (!effectiveFormAnchor) return TRIGGER_POSITIONER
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
