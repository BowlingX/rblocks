import {
  type ReactNode,
  type RefObject,
  createContext,
  use,
  useEffect,
  useMemo,
  useState,
} from 'react'

import { DROPDOWN_COLLISION_AVOIDANCE } from '#ui/form/popup-surface.js'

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
  /** Whether popups fly out beside the form: its position is `left` and the form leaves room beside it. */
  besideForm: boolean
}

const SIDE_OFFSET = 16
const COLLISION_PADDING = 5
const POPUP_MIN_WIDTH = 16 * 16
const SIDE_POPUP_ROOM = POPUP_MIN_WIDTH + SIDE_OFFSET + COLLISION_PADDING

function useBesideForm(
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
  return position === 'left' && roomBeside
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
  position = 'bottom',
  children,
}: FormAnchorProviderProps) {
  const besideForm = useBesideForm(formRef, position)
  const value = useMemo<FormAnchorContextValue>(
    () => ({ formRef, besideForm }),
    [formRef, besideForm],
  )
  return <FormAnchorContext value={value}>{children}</FormAnchorContext>
}

const TRIGGER_POSITIONER = {
  collisionAvoidance: DROPDOWN_COLLISION_AVOIDANCE,
}

/**
 * Returns `positionerProps` that anchor a popover against the form's bounds
 * at the trigger's vertical position when the form's position is `left`, so
 * the popup flies out the side of the form column. Otherwise, outside a
 * `<FormAnchorProvider>`, nested inside another form popover, or while the
 * form leaves no room beside it, the popover opens under its trigger.
 */
export function useFormAnchorPositioner(
  triggerRef: RefObject<HTMLElement | null>,
) {
  const insidePopup = useInsideFormPopover()
  const formAnchor = useFormAnchor()
  const formRef =
    !insidePopup && formAnchor?.besideForm ? formAnchor.formRef : null

  return useMemo(() => {
    if (!formRef) return TRIGGER_POSITIONER
    return {
      side: 'left' as const,
      sideOffset: SIDE_OFFSET,
      collisionPadding: COLLISION_PADDING,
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
      collisionAvoidance: { side: 'flip', align: 'shift' } as const,
    }
  }, [formRef, triggerRef])
}
