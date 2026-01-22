'use client';

import { Collapsible } from '@base-ui/react/collapsible';
import { mergeProps } from '@base-ui/react/merge-props';
import { useRender } from '@base-ui/react/use-render';
import { ChevronRight } from '@untitledui/icons/ChevronRight';
import clsx from 'clsx';
import {
  type ComponentProps,
  type ComponentPropsWithRef,
  forwardRef,
  type ReactElement,
  type ReactNode,
  useMemo,
} from 'react';
import { PanelContext, usePanelContext } from './panel-context';
import styles from './styles.module.css';

// ============================================================================
// Panel Root
// ============================================================================

export interface PanelProps extends Omit<ComponentProps<'div'>, 'title'> {
  /**
   * Allows you to replace the default rendered element with your own.
   * @see https://base-ui.com/react/handbook/composition
   */
  render?:
    | ReactElement<ComponentPropsWithRef<'div'>>
    | ((props: ComponentPropsWithRef<'div'>) => ReactElement);
  /** Whether the panel is collapsible */
  collapsible?: boolean;
  /** Controlled open state (only applicable when collapsible) */
  open?: boolean;
  /** Callback when open state changes (only applicable when collapsible) */
  onOpenChange?: (open: boolean) => void;
  /** Default open state when uncontrolled (only applicable when collapsible) */
  defaultOpen?: boolean;
  /** Whether the panel is disabled */
  disabled?: boolean;
  /** The panel content - typically Panel.Header, Panel.Body, Panel.Footer */
  children: ReactNode;
}

const PanelRoot = forwardRef<HTMLDivElement, PanelProps>(function PanelRoot(
  {
    render,
    collapsible = false,
    open,
    onOpenChange,
    defaultOpen = true,
    disabled = false,
    children,
    className,
    ...rest
  },
  ref,
) {
  const contextValue = useMemo(
    () => ({ collapsible, disabled }),
    [collapsible, disabled],
  );

  const element = useRender({
    render,
    ref,
    props: mergeProps<'div'>(rest, {
      className: clsx(styles.root, className),
      children: (
        <PanelContext.Provider value={contextValue}>
          {children}
        </PanelContext.Provider>
      ),
    }),
  });

  if (collapsible) {
    return (
      <Collapsible.Root
        ref={ref}
        defaultOpen={defaultOpen}
        open={open}
        onOpenChange={onOpenChange}
        disabled={disabled}
        className={clsx(styles.root, className)}
        render={render}
        {...(rest as ComponentProps<typeof Collapsible.Root>)}
      >
        <PanelContext.Provider value={contextValue}>
          {children}
        </PanelContext.Provider>
      </Collapsible.Root>
    );
  }

  return element;
});

// ============================================================================
// Panel Header
// ============================================================================

export interface PanelHeaderProps extends Omit<ComponentProps<'div'>, 'title'> {
  /** The title displayed in the header */
  title: ReactNode;
  /** Optional content to display at the end of the header (e.g., actions, badges) */
  suffix?: ReactNode;
}

function PanelHeaderCollapsible({
  title,
  suffix,
  className,
  ...rest
}: PanelHeaderProps) {
  return (
    <div className={clsx(styles.headerWrapper, className)} {...rest}>
      <Collapsible.Trigger className={styles.header}>
        <ChevronRight className={styles.headerIcon} />
        <span className={styles.headerTitle}>{title}</span>
      </Collapsible.Trigger>
      {suffix && <div className={styles.headerSuffix}>{suffix}</div>}
    </div>
  );
}

function PanelHeaderStatic({
  title,
  suffix,
  className,
  ...rest
}: PanelHeaderProps) {
  return (
    <div
      className={clsx(styles.header, styles.headerStatic, className)}
      {...rest}
    >
      <span className={styles.headerTitle}>{title}</span>
      {suffix}
    </div>
  );
}

function PanelHeader(props: PanelHeaderProps) {
  const { collapsible } = usePanelContext();

  if (collapsible) {
    return <PanelHeaderCollapsible {...props} />;
  }
  return <PanelHeaderStatic {...props} />;
}

// ============================================================================
// Panel Body
// ============================================================================

export interface PanelBodyProps extends ComponentProps<'div'> {
  /** The body content */
  children: ReactNode;
}

function PanelBodyCollapsible({
  children,
  className,
  ...rest
}: PanelBodyProps) {
  return (
    <Collapsible.Panel className={styles.panel}>
      <div className={clsx(styles.body, className)} {...rest}>
        {children}
      </div>
    </Collapsible.Panel>
  );
}

function PanelBodyStatic({ children, className, ...rest }: PanelBodyProps) {
  return (
    <div className={clsx(styles.body, className)} {...rest}>
      {children}
    </div>
  );
}

function PanelBody(props: PanelBodyProps) {
  const { collapsible } = usePanelContext();

  if (collapsible) {
    return <PanelBodyCollapsible {...props} />;
  }
  return <PanelBodyStatic {...props} />;
}

// ============================================================================
// Panel Footer
// ============================================================================

export interface PanelFooterProps extends ComponentProps<'div'> {
  /** The footer content */
  children: ReactNode;
}

function PanelFooter({ children, className, ...rest }: PanelFooterProps) {
  return (
    <div className={clsx(styles.footer, className)} {...rest}>
      {children}
    </div>
  );
}

// ============================================================================
// Compound Component Export
// ============================================================================

const Panel = Object.assign(PanelRoot, {
  Header: PanelHeader,
  Body: PanelBody,
  Footer: PanelFooter,
});

export default Panel;
export { Panel };
