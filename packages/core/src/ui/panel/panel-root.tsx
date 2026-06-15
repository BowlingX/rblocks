'use client'

import { type ComponentProps, type ReactNode, type Ref, useMemo } from 'react'

import { Collapsible } from '@base-ui/react/collapsible'
import { mergeProps } from '@base-ui/react/merge-props'
import { useRender } from '@base-ui/react/use-render'
import { cx } from 'cva'

import baseStyles from '../shared/collapsible-base.module.css'
import { PanelContext } from './panel-context.js'
import styles from './styles.module.css'

type CollapsibleRootProps = ComponentProps<typeof Collapsible.Root>

export interface PanelProps
  extends
    Omit<ComponentProps<'div'>, 'title'>,
    Pick<
      CollapsibleRootProps,
      'render' | 'open' | 'onOpenChange' | 'defaultOpen' | 'disabled'
    > {
  /** Whether the panel is collapsible */
  collapsible?: boolean
  /** The panel content - typically Panel.Header, Panel.Body, Panel.Footer */
  children: ReactNode
  ref?: Ref<HTMLDivElement>
}

type StaticProps = Omit<
  PanelProps,
  'open' | 'onOpenChange' | 'defaultOpen' | 'collapsible'
>

function StaticRoot({
  render,
  disabled = false,
  children,
  className,
  ref,
  ...rest
}: StaticProps) {
  const contextValue = useMemo(
    () => ({ collapsible: false, disabled }),
    [disabled],
  )
  return useRender({
    render,
    ref,
    props: mergeProps<'div'>(rest, {
      className: cx(baseStyles['root'], styles['root'], className),
      children: (
        <PanelContext.Provider value={contextValue}>
          {children}
        </PanelContext.Provider>
      ),
    }),
  })
}

type CollapsibleProps = Omit<PanelProps, 'collapsible'>

function CollapsibleRoot({
  render,
  open,
  onOpenChange,
  defaultOpen = true,
  disabled = false,
  children,
  className,
  ref,
  ...rest
}: CollapsibleProps) {
  const contextValue = useMemo(
    () => ({ collapsible: true, disabled }),
    [disabled],
  )
  return (
    <Collapsible.Root
      ref={ref}
      defaultOpen={defaultOpen}
      open={open}
      onOpenChange={onOpenChange}
      disabled={disabled}
      className={cx(baseStyles['root'], styles['root'], className)}
      render={render}
      {...(rest as CollapsibleRootProps)}
    >
      <PanelContext.Provider value={contextValue}>
        {children}
      </PanelContext.Provider>
    </Collapsible.Root>
  )
}

export function Root({ collapsible = false, ...rest }: PanelProps) {
  if (collapsible) return <CollapsibleRoot data-cmp="Panel" {...rest} />
  return <StaticRoot data-cmp="Panel" {...rest} />
}
