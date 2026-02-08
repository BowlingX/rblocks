import { Popover as BasePopover } from '@base-ui/react/popover';
import clsx from 'clsx';
import {
  createContext,
  type ReactNode,
  type RefObject,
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

// ---------------------------------------------------------------------------
// Payload type
// ---------------------------------------------------------------------------

interface FormPopoverPayload {
  content: ReactNode;
  title?: ReactNode;
  description?: ReactNode;
}

// ---------------------------------------------------------------------------
// Contexts
// ---------------------------------------------------------------------------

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

// ---------------------------------------------------------------------------
// FormPopover.Root
// ---------------------------------------------------------------------------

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
                      <div className={styles.content}>{payload.content}</div>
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

// ---------------------------------------------------------------------------
// FormPopover.Trigger
// ---------------------------------------------------------------------------

interface TriggerProps {
  fieldId: string;
  payload: FormPopoverPayload;
  children: ReactNode;
}

function Trigger({ fieldId, payload, children }: TriggerProps) {
  const { handle, setActiveTrigger } = useFormPopoverContext();
  const navigation = useFormNavigationOptional();
  const triggerRef = useRef<HTMLElement | null>(null);

  // Register with FormNavigation for programmatic opening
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

  return (
    <BasePopover.Trigger
      handle={handle}
      payload={payload}
      id={fieldId}
      nativeButton={false}
      render={({ ref, onClick, onKeyDown, className, ...restProps }) => (
        // biome-ignore lint/a11y/noStaticElementInteractions: Base UI spreads role via restProps
        <div
          {...restProps}
          className={clsx(styles.trigger, className)}
          ref={(el) => {
            triggerRef.current = el;
            if (typeof ref === 'function') ref(el);
            else if (ref)
              (ref as React.MutableRefObject<HTMLElement | null>).current = el;
          }}
          onClick={(e) => {
            setActiveTrigger(e.currentTarget);
            onClick?.(e);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setActiveTrigger(e.currentTarget);
              // Use handle.open() directly instead of Base UI's onKeyDown
              // to always switch (not toggle), preserving the transition animation.
              handle.open(fieldId);
              return;
            }
            onKeyDown?.(e);
          }}
        >
          {children}
        </div>
      )}
    />
  );
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

export const FormPopover = { Root, Trigger };
