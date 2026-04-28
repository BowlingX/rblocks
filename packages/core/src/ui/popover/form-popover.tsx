import {
  type ComponentProps,
  type ReactNode,
  type RefObject,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'

import { Popover as BasePopover } from '@base-ui/react/popover'
import { clsx } from 'clsx'

import { useFormNavigationOptional } from '#ui/form/json-form/theme/form-navigation-context.jsx'
import { usePortalContainer } from '#ui/theme'

import styles from './form-popover.module.css'
import {
  PopoverArrow,
  PopoverDescription,
  PopoverTitle,
} from './popover-parts.js'
import sharedStyles from './styles.module.css'

interface FormPopoverPayload {
  content: ReactNode
  title?: ReactNode
  description?: ReactNode
}

interface FormPopoverContextValue {
  handle: BasePopover.Handle<FormPopoverPayload>
  activeTriggerId: string | null
}

const FormPopoverContext = createContext<FormPopoverContextValue | null>(null)

function useFormPopoverContext() {
  const ctx = useContext(FormPopoverContext)
  if (!ctx) {
    throw new Error('FormPopover.Trigger must be used inside FormPopover.Root')
  }
  return ctx
}

/** True when rendering inside the form popover popup */
const InsideFormPopoverContext = createContext(false)

export function useInsideFormPopover() {
  return useContext(InsideFormPopoverContext)
}

export function useHasFormPopover() {
  return useContext(FormPopoverContext) !== null
}

interface RootProps {
  formRef: RefObject<HTMLElement | null>
  position?: 'left' | 'bottom'
  children: ReactNode
}

const collisionAvoidance = { side: 'flip', align: 'shift' } as const

function Root({ formRef, children, position }: RootProps) {
  const handle = useMemo(
    () => BasePopover.createHandle<FormPopoverPayload>(),
    [],
  )
  const [activeDomRect, setActiveDomRect] = useState<DOMRect | null>(null)
  const [activeTriggerId, setActiveTriggerId] = useState<string | null>(null)
  const portalContainer = usePortalContainer()

  const anchor = useMemo(
    () => ({
      getBoundingClientRect() {
        const formRect = formRef.current?.getBoundingClientRect()
        const triggerRect = activeDomRect

        if (!formRect || !triggerRect) {
          return new DOMRect()
        }

        return new DOMRect(
          formRect.x,
          triggerRect.y,
          formRect.width,
          triggerRect.height,
        )
      },
    }),
    [formRef, activeDomRect],
  )

  const ctxValue = useMemo(
    () => ({ handle, activeTriggerId }),
    [handle, activeTriggerId],
  )

  const onOpenChange = useCallback<
    NonNullable<ComponentProps<typeof BasePopover.Root>['onOpenChange']>
  >((open, eventDetails) => {
    if (open && eventDetails?.trigger instanceof HTMLElement) {
      setActiveDomRect(eventDetails.trigger.getBoundingClientRect())
      setActiveTriggerId(eventDetails.trigger.id || null)
    } else if (!open) {
      setActiveTriggerId(null)
    }
  }, [])

  return (
    <FormPopoverContext.Provider value={ctxValue}>
      {children}
      <BasePopover.Root onOpenChange={onOpenChange} handle={handle}>
        {({ payload }) => (
          <BasePopover.Portal container={portalContainer}>
            <BasePopover.Positioner
              side={position || 'left'}
              sideOffset={16}
              anchor={anchor}
              collisionAvoidance={collisionAvoidance}
              className={styles['positioner']}
            >
              <BasePopover.Popup
                className={clsx(sharedStyles['popup'], styles['popup'])}
              >
                <PopoverArrow />
                <PopoverTitle>{payload?.title}</PopoverTitle>
                <PopoverDescription>{payload?.description}</PopoverDescription>
                <InsideFormPopoverContext.Provider value={true}>
                  {payload?.content}
                </InsideFormPopoverContext.Provider>
              </BasePopover.Popup>
            </BasePopover.Positioner>
          </BasePopover.Portal>
        )}
      </BasePopover.Root>
    </FormPopoverContext.Provider>
  )
}

interface TriggerProps extends Pick<
  ComponentProps<typeof BasePopover.Trigger>,
  'render' | 'nativeButton'
> {
  fieldId: string
  payload: FormPopoverPayload
}

function Trigger({
  fieldId,
  payload,
  render,
  nativeButton = false,
}: TriggerProps) {
  const { handle, activeTriggerId } = useFormPopoverContext()
  const navigation = useFormNavigationOptional()

  useEffect(() => {
    if (!navigation) return

    return navigation.registerContainer(fieldId, {
      expand: () => {
        handle.open(fieldId)
      },
      isExpanded: () => handle.isOpen,
    })
  }, [navigation, fieldId, handle])

  // Close the popover on trigger unmount when this trigger owns it (e.g. a
  // virtualized list scrolled the trigger's row out of view). Otherwise the
  // popup keeps rendering stale content backed by closures whose host has
  // unmounted, and edits made in it would not propagate correctly.
  const activeTriggerIdRef = useRef(activeTriggerId)
  activeTriggerIdRef.current = activeTriggerId
  useEffect(() => {
    return () => {
      if (handle.isOpen && activeTriggerIdRef.current === fieldId) {
        handle.close()
      }
    }
  }, [handle, fieldId])

  return (
    <BasePopover.Trigger
      handle={handle}
      className={styles['trigger']}
      payload={payload}
      id={fieldId}
      nativeButton={nativeButton}
      render={render}
    />
  )
}

export const FormPopover = { Root, Trigger }
