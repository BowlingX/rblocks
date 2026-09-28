'use client'

import { Children, type ReactNode, isValidElement, useMemo } from 'react'

import { Tabs as BaseTabs } from '@base-ui/react/tabs'
import { cx } from 'cva'

import { iconBox } from '#ui/shared/icon-box.js'
import { WithTooltip } from '#ui/tooltip'

import styles from './styles.module.css'
import { Item, type TabsItemProps } from './tabs-item.js'

type Orientation = 'horizontal' | 'vertical'

interface TabItemData {
  value: string
  label: ReactNode
  icon?: ReactNode
  disabled?: boolean
  padded?: boolean
  content: ReactNode
}

interface TabTriggerProps {
  tab: TabItemData
  iconOnly: boolean
}

function IconTabTrigger({ tab }: { tab: TabItemData }) {
  return (
    <WithTooltip
      label={tab.label}
      render={
        <BaseTabs.Tab
          value={tab.value}
          disabled={tab.disabled}
          className={styles['tab']}
          aria-label={typeof tab.label === 'string' ? tab.label : undefined}
        >
          <span className={iconBox({ size: 'md' })}>{tab.icon}</span>
        </BaseTabs.Tab>
      }
    />
  )
}

function TabTrigger({ tab, iconOnly }: TabTriggerProps) {
  if (iconOnly) return <IconTabTrigger tab={tab} />
  return (
    <BaseTabs.Tab
      value={tab.value}
      disabled={tab.disabled}
      className={styles['tab']}
    >
      {tab.icon && <span className={iconBox({ size: 'sm' })}>{tab.icon}</span>}
      <span className={styles['label']}>{tab.label}</span>
    </BaseTabs.Tab>
  )
}

export interface TabsRootProps {
  /** Default active tab value */
  defaultValue?: string
  /** Controlled active tab value */
  value?: string
  /** Callback when active tab changes */
  onValueChange?: (value: string) => void
  /** Tab list orientation */
  orientation?: Orientation
  /** Hide the label text in the tab trigger (icon-only). Useful for narrow vertical strips. */
  iconOnly?: boolean
  /** Additional class name */
  className?: string
  /** Tabs.Item children */
  children: ReactNode
}

/**
 * Tabs.Root renders a tabbed interface from Tabs.Item children.
 * Supports horizontal and vertical orientations; vertical tabs work well with
 * the `iconOnly` flag for narrow side strips.
 */
export function Root({
  defaultValue,
  value,
  onValueChange,
  orientation = 'horizontal',
  iconOnly = false,
  className,
  children,
}: TabsRootProps) {
  const items = useMemo(() => {
    const result: TabItemData[] = []
    Children.forEach(children, (child) => {
      if (isValidElement(child) && child.type === Item) {
        const props = child.props as TabsItemProps
        result.push({
          value: props.value,
          label: props.label,
          icon: props.icon,
          disabled: props.disabled,
          padded: props.padded,
          content: props.children,
        })
      }
    })
    return result
  }, [children])

  const initialValue = defaultValue ?? items[0]?.value

  return (
    <BaseTabs.Root
      defaultValue={initialValue}
      value={value}
      onValueChange={onValueChange}
      orientation={orientation}
      className={cx(
        styles['root'],
        styles[`orientation-${orientation}`],
        iconOnly && styles['iconOnly'],
        className,
      )}
    >
      <BaseTabs.List
        className={cx(styles['list'], styles[`list-${orientation}`])}
      >
        {items.map((tab) => (
          <TabTrigger key={tab.value} tab={tab} iconOnly={iconOnly} />
        ))}
        <BaseTabs.Indicator className={styles['indicator']} />
      </BaseTabs.List>
      <div className={styles['panels']}>
        {items.map((tab) => (
          <BaseTabs.Panel
            key={tab.value}
            value={tab.value}
            className={cx(styles['panel'], tab.padded && styles['panelPadded'])}
            // Panels here always hold focusable content, so they need no tab stop of their own.
            tabIndex={-1}
          >
            {tab.content}
          </BaseTabs.Panel>
        ))}
      </div>
    </BaseTabs.Root>
  )
}
