import {
  type ReactNode,
  type RefObject,
  createContext,
  use,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
} from 'react'

import { DROPDOWN_COLLISION_AVOIDANCE } from '#ui/form/popup-surface.js'

import { useFormPopupElement } from './popup-scope.js'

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

/** Room below a trigger that fits most pages, so that a taller one opened later isn't squeezed. */
const PAGE_ROOM = 16 * 24

function sideWithRoom(trigger: HTMLElement) {
  const { top, bottom } = trigger.getBoundingClientRect()
  const below =
    (trigger.ownerDocument.defaultView ?? window).innerHeight - bottom
  return below >= PAGE_ROOM || below >= top ? 'bottom' : 'top'
}

/** The side of the trigger to open on, chosen anew each time the popover opens. */
function useTriggerSide(
  triggerRef: RefObject<HTMLElement | null>,
  open: boolean,
) {
  const [side, setSide] = useState<'bottom' | 'top'>('bottom')
  useLayoutEffect(() => {
    if (open && triggerRef.current) setSide(sideWithRoom(triggerRef.current))
  }, [open, triggerRef])
  return side
}

/**
 * Returns `positionerProps` that anchor a popover against the form's bounds
 * at the trigger's vertical position when the form's position is `left`, so
 * the popup flies out the side of the form column. Otherwise, outside a
 * `<FormAnchorProvider>`, nested inside another form popover, or while the
 * form leaves no room beside it, the popover opens under its trigger; given
 * `open`, it opens above where a tall page has more room.
 */
export function useFormAnchorPositioner(
  triggerRef: RefObject<HTMLElement | null>,
  open = false,
) {
  const insidePopup = useFormPopupElement() !== null
  const formAnchor = useFormAnchor()
  const formRef =
    !insidePopup && formAnchor?.besideForm ? formAnchor.formRef : null
  const triggerSide = useTriggerSide(triggerRef, open && formRef === null)

  return useMemo(() => {
    if (!formRef) {
      return {
        side: triggerSide,
        collisionAvoidance: DROPDOWN_COLLISION_AVOIDANCE,
      }
    }
    return {
      side: 'left' as const,
      // The top edge stays where it is while the page inside changes.
      align: 'start' as const,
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
  }, [formRef, triggerRef, triggerSide])
}
