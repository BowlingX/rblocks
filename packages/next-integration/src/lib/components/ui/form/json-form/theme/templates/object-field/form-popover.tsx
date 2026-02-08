import { Popover as BasePopover } from '@base-ui/react/popover';
import { useRender } from '@base-ui/react/use-render';
import React, {
  createContext,
  type ReactElement,
  type ReactNode,
  type RefObject,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { ArrowSvg } from '@/lib/components/ui/shared/icons/arrow';
import { usePortalContainer } from '@/lib/components/ui/theme';
import { useFormNavigationOptional } from '../../form-navigation-context';
import styles from './form-popover.module.css';

interface FormPopoverPayload {
  content: ReactNode;
  title?: ReactNode;
  description?: ReactNode;
}

interface FormPopoverContextValue {
  handle: BasePopover.Handle<FormPopoverPayload>;
  setActiveTrigger: (el: HTMLElement) => void;
}

const FormPopoverContext = createContext<FormPopoverContextValue | null>(null);

function useFormPopoverContext() {
  const ctx = useContext(FormPopoverContext);
  if (!ctx) {
    throw new Error('FormPopover.Trigger must be used inside FormPopover.Root');
  }
  return ctx;
}

/** True when rendering inside the form popover popup */
const InsideFormPopoverContext = createContext(false);

export function useInsideFormPopover() {
  return useContext(InsideFormPopoverContext);
}

interface RootProps {
  formRef: RefObject<HTMLElement | null>;
  children: ReactNode;
}

function Root({ formRef, children }: RootProps) {
  const handle = useMemo(
    () => BasePopover.createHandle<FormPopoverPayload>(),
    [],
  );
  const [activeTriggerEl, setActiveTriggerEl] = useState<HTMLElement | null>(
    null,
  );
  const portalContainer = usePortalContainer();

  // VirtualElement: X from the form container, Y from the active trigger.
  // Recomputed (new object reference) when activeTriggerEl changes,
  // which tells Floating UI to re-resolve the anchor position.
  const anchor = useMemo(
    () => ({
      getBoundingClientRect() {
        const formRect = formRef.current?.getBoundingClientRect();
        const triggerRect = activeTriggerEl?.getBoundingClientRect();
        if (!formRect || !triggerRect) return new DOMRect();
        return new DOMRect(
          formRect.x,
          triggerRect.y,
          formRect.width,
          triggerRect.height,
        );
      },
    }),
    [formRef, activeTriggerEl],
  );

  const ctxValue = useMemo(
    () => ({ handle, setActiveTrigger: setActiveTriggerEl }),
    [handle],
  );

  return (
    <FormPopoverContext.Provider value={ctxValue}>
      {children}
      <BasePopover.Root handle={handle}>
        {({ payload }) =>
          payload && (
            <BasePopover.Portal container={portalContainer}>
              <BasePopover.Positioner
                side="left"
                sideOffset={16}
                anchor={anchor}
                collisionAvoidance={{ side: 'flip', align: 'shift' }}
                className={styles.positioner}
              >
                <BasePopover.Popup className={styles.popup}>
                  <BasePopover.Arrow className={styles.arrow}>
                    <ArrowSvg />
                  </BasePopover.Arrow>
                  <BasePopover.Viewport className={styles.viewport}>
                    {payload.title && (
                      <BasePopover.Title className={styles.title}>
                        {payload.title}
                      </BasePopover.Title>
                    )}
                    {payload.description && (
                      <BasePopover.Description className={styles.description}>
                        {payload.description}
                      </BasePopover.Description>
                    )}
                    <InsideFormPopoverContext.Provider value={true}>
                      {payload.content}
                    </InsideFormPopoverContext.Provider>
                  </BasePopover.Viewport>
                </BasePopover.Popup>
              </BasePopover.Positioner>
            </BasePopover.Portal>
          )
        }
      </BasePopover.Root>
    </FormPopoverContext.Provider>
  );
}

interface TriggerProps {
  fieldId: string;
  payload: FormPopoverPayload;
  render: ReactElement;
}

function Trigger({ fieldId, payload, render: renderProp }: TriggerProps) {
  const { handle, setActiveTrigger } = useFormPopoverContext();
  const navigation = useFormNavigationOptional();
  const triggerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!navigation) return;

    return navigation.registerContainer(fieldId, {
      expand: () => {
        if (triggerRef.current) {
          setActiveTrigger(triggerRef.current);
        }
        handle.open(fieldId);
      },
      isExpanded: () => handle.isOpen,
    });
  }, [navigation, fieldId, handle, setActiveTrigger]);

  const element = useRender({
    render: renderProp,
    ref: triggerRef,
  });

  const onClick = useCallback(
    (e: React.MouseEvent<HTMLElement>) => {
      setActiveTrigger(e.currentTarget);
    },
    [setActiveTrigger],
  );

  return (
    <BasePopover.Trigger
      handle={handle}
      onClick={onClick}
      className={styles.trigger}
      payload={payload}
      id={fieldId}
      nativeButton={false}
      render={element}
    />
  );
}

export const FormPopover = { Root, Trigger };
