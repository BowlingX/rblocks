'use client'

import {
  type ComponentProps,
  type ComponentPropsWithRef,
  type ReactElement,
  type ReactNode,
  type Ref,
  useMemo,
} from 'react'

import { Collapsible } from '@base-ui/react/collapsible'
import { mergeProps } from '@base-ui/react/merge-props'
import { useRender } from '@base-ui/react/use-render'
import { clsx } from 'clsx'
import { ChevronRight } from 'lucide-react'

import baseStyles from '../shared/collapsible-base.module.css'
import { PanelContext, usePanelContext } from './panel-context.js'
import styles from './styles.module.css'

export interface PanelProps extends Omit<ComponentProps<'div'>, 'title'> {
  /**
   * Allows you to replace the default rendered element with your own.
   * @see https://base-ui.com/react/handbook/composition
   */
  render?:
    | ReactElement<ComponentPropsWithRef<'div'>>
    | ((props: ComponentPropsWithRef<'div'>) => ReactElement)
  /** Whether the panel is collapsible */
  collapsible?: boolean
  /** Controlled open state (only applicable when collapsible) */
  open?: boolean
  /** Callback when open state changes (only applicable when collapsible) */
  onOpenChange?: (open: boolean) => void
  /** Default open state when uncontrolled (only applicable when collapsible) */
  defaultOpen?: boolean
  /** Whether the panel is disabled */
  disabled?: boolean
  /** The panel content - typically Panel.Header, Panel.Body, Panel.Footer */
  children: ReactNode
  ref?: Ref<HTMLDivElement>
}

function PanelRoot({
  render,
  collapsible = false,
  open,
  onOpenChange,
  defaultOpen = true,
  disabled = false,
  children,
  className,
  ref,
  ...rest
}: PanelProps) {
  const contextValue = useMemo(
    () => ({ collapsible, disabled }),
    [collapsible, disabled],
  )

  const element = useRender({
    render,
    ref,
    props: mergeProps<'div'>(rest, {
      className: clsx(baseStyles['root'], styles['root'], className),
      children: (
        <PanelContext.Provider value={contextValue}>
          {children}
        </PanelContext.Provider>
      ),
    }),
  })

  if (collapsible) {
    return (
      <Collapsible.Root
        ref={ref}
        defaultOpen={defaultOpen}
        open={open}
        onOpenChange={onOpenChange}
        disabled={disabled}
        className={clsx(baseStyles['root'], styles['root'], className)}
        render={render}
        {...(rest as ComponentProps<typeof Collapsible.Root>)}
      >
        <PanelContext.Provider value={contextValue}>
          {children}
        </PanelContext.Provider>
      </Collapsible.Root>
    )
  }

  return element
}

export interface PanelHeaderProps extends Omit<ComponentProps<'div'>, 'title'> {
  /** The title displayed in the header */
  title: ReactNode
  /** Optional content to display at the end of the header (e.g., actions, badges) */
  suffix?: ReactNode
}

function PanelHeaderCollapsible({
  title,
  suffix,
  className,
  ...rest
}: PanelHeaderProps) {
  return (
    <div
      className={clsx(
        baseStyles['triggerWrapper'],
        styles['headerWrapper'],
        className,
      )}
      {...rest}
    >
      <Collapsible.Trigger
        className={clsx(baseStyles['trigger'], styles['header'])}
      >
        <ChevronRight className={baseStyles['triggerIcon']} />
        <span className={styles['headerTitle']}>{title}</span>
      </Collapsible.Trigger>
      {suffix && (
        <div className={clsx(baseStyles['suffix'], styles['headerSuffix'])}>
          {suffix}
        </div>
      )}
    </div>
  )
}

function PanelHeaderStatic({
  title,
  suffix,
  className,
  ...rest
}: PanelHeaderProps) {
  return (
    <div
      className={clsx(
        baseStyles['triggerWrapper'],
        styles['headerWrapper'],
        styles['headerStatic'],
        className,
      )}
      {...rest}
    >
      <div className={clsx(baseStyles['trigger'], styles['header'])}>
        <span className={styles['headerTitle']}>{title}</span>
        {suffix}
      </div>
    </div>
  )
}

function PanelHeader(props: PanelHeaderProps) {
  const { collapsible } = usePanelContext()

  if (collapsible) {
    return <PanelHeaderCollapsible {...props} />
  }
  return <PanelHeaderStatic {...props} />
}

export interface PanelBodyProps extends ComponentProps<'div'> {
  /** The body content */
  children: ReactNode
}

function PanelBodyCollapsible({
  children,
  className,
  ...rest
}: PanelBodyProps) {
  return (
    <Collapsible.Panel className={clsx(baseStyles['panel'], styles['panel'])}>
      <div className={clsx(styles['body'], className)} {...rest}>
        {children}
      </div>
    </Collapsible.Panel>
  )
}

function PanelBodyStatic({ children, className, ...rest }: PanelBodyProps) {
  return (
    <div className={clsx(styles['body'], className)} {...rest}>
      {children}
    </div>
  )
}

function PanelBody(props: PanelBodyProps) {
  const { collapsible } = usePanelContext()

  if (collapsible) {
    return <PanelBodyCollapsible data-panel="" {...props} />
  }
  return <PanelBodyStatic data-panel="" {...props} />
}

export interface PanelFooterProps extends ComponentProps<'div'> {
  /** The footer content */
  children: ReactNode
}

function PanelFooter({ children, className, ...rest }: PanelFooterProps) {
  return (
    <div className={clsx(styles['footer'], className)} {...rest}>
      {children}
    </div>
  )
}

const Panel = Object.assign(PanelRoot, {
  Header: PanelHeader,
  Body: PanelBody,
  Footer: PanelFooter,
})

export { Panel }
