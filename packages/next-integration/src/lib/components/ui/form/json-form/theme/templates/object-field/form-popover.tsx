import { Popover as BasePopover } from '@base-ui/react/popover'
import {
  type ComponentProps,
  createContext,
  type ReactNode,
  type RefObject,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react'
import { ArrowSvg } from '@/lib/components/ui/shared/icons/arrow'
import { usePortalContainer } from '@/lib/components/ui/theme'
import { useFormNavigationOptional } from '../../form-navigation-context'
import styles from './form-popover.module.css'

interface FormPopoverPayload {
  content: ReactNode
  title?: ReactNode
  description?: ReactNode
}

interface FormPopoverContextValue {
  handle: BasePopover.Handle<FormPopoverPayload>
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
  children: ReactNode
}

const colisionAvoidance = { side: 'flip', align: 'shift' } as const

function Root({ formRef, children }: RootProps) {
  const handle = useMemo(
    () => BasePopover.createHandle<FormPopoverPayload>(),
    [],
  )
  const [activeTriggerEl, setActiveTriggerEl] = useState<HTMLElement | null>(
    null,
  )
  const portalContainer = usePortalContainer()

  // VirtualElement: X from the form container, Y from the active trigger.
  const anchor = useMemo(
    () => ({
      getBoundingClientRect() {
        const formRect = formRef.current?.getBoundingClientRect()
        const triggerRect = activeTriggerEl?.getBoundingClientRect()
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
    [formRef, activeTriggerEl],
  )

  const ctxValue = useMemo(() => ({ handle }), [handle])

  const onOpenChange = useCallback<
    NonNullable<ComponentProps<typeof BasePopover.Root>['onOpenChange']>
  >((open, eventDetails) => {
    if (open) {
      if (eventDetails?.trigger instanceof HTMLElement) {
        setActiveTriggerEl(eventDetails.trigger)
      }
    }
  }, [])

  return (
    <FormPopoverContext.Provider value={ctxValue}>
      {children}
      <BasePopover.Root onOpenChange={onOpenChange} handle={handle}>
        {({ payload }) => (
          <BasePopover.Portal container={portalContainer}>
            <BasePopover.Positioner
              side="left"
              sideOffset={16}
              anchor={anchor}
              collisionAvoidance={colisionAvoidance}
              className={styles.positioner}
            >
              <BasePopover.Popup className={styles.popup}>
                <BasePopover.Arrow className={styles.arrow}>
                  <ArrowSvg />
                </BasePopover.Arrow>
                <BasePopover.Viewport className={styles.viewport}>
                  {payload?.title && (
                    <BasePopover.Title className={styles.title}>
                      {payload.title}
                    </BasePopover.Title>
                  )}
                  {payload?.description && (
                    <BasePopover.Description className={styles.description}>
                      {payload.description}
                    </BasePopover.Description>
                  )}
                  <InsideFormPopoverContext.Provider value={true}>
                    {payload?.content}
                  </InsideFormPopoverContext.Provider>
                </BasePopover.Viewport>
              </BasePopover.Popup>
            </BasePopover.Positioner>
          </BasePopover.Portal>
        )}
      </BasePopover.Root>
    </FormPopoverContext.Provider>
  )
}

interface TriggerProps
  extends Pick<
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
  const { handle } = useFormPopoverContext()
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

  return (
    <BasePopover.Trigger
      handle={handle}
      className={styles.trigger}
      payload={payload}
      id={fieldId}
      nativeButton={nativeButton}
      render={render}
    />
  )
}

export const FormPopover = { Root, Trigger }
