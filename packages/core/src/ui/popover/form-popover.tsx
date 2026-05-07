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
export function useInsideFormPopover() {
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
 * Returns the form-anchor context when the caller is rendered inside a
 * `<FormAnchorProvider>`. Per-trigger popovers in the form use it to
 * position their popup against the form's bounds (e.g. flying out to the
 * left of the inspector sidebar) instead of against the trigger element.
 */
export function useFormAnchor() {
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
