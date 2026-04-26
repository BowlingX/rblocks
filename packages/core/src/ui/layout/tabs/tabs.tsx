'use client'

import {
  Children,
  type ReactNode,
  createContext,
  isValidElement,
  use,
  useMemo,
} from 'react'

import { Tabs as BaseTabs } from '@base-ui/react/tabs'
import { clsx } from 'clsx'

import styles from './styles.module.css'

type Orientation = 'horizontal' | 'vertical'

interface TabItemData {
  value: string
  label: ReactNode
  icon?: ReactNode
  disabled?: boolean
  content: ReactNode
}

const TabsContext = createContext<{ items: TabItemData[] } | null>(null)

interface ItemProps {
  /** Unique identifier for the tab */
  value: string
  /** Label displayed in the tab trigger */
  label: ReactNode
  /** Whether the tab is disabled */
  disabled?: boolean
  /** Optional icon before the label */
  icon?: ReactNode
  /** Content rendered when tab is active */
  children: ReactNode
}

/**
 * Tabs.Item defines a single tab with its trigger label and panel content.
 * Must be a direct child of Tabs.Root.
 */
function Item(_props: ItemProps) {
  // This component doesn't render anything directly - it's used as a data source
  // by Tabs.Root which extracts props from children
  return null
}

const ariaLabelOf = (label: ReactNode, iconOnly: boolean) =>
  iconOnly && typeof label === 'string' ? label : undefined

interface TabTriggerProps {
  tab: TabItemData
  iconOnly: boolean
}

function TabTrigger({ tab, iconOnly }: TabTriggerProps) {
  return (
    <BaseTabs.Tab
      value={tab.value}
      disabled={tab.disabled}
      className={styles['tab']}
      aria-label={ariaLabelOf(tab.label, iconOnly)}
    >
      {tab.icon && <span className={styles['icon']}>{tab.icon}</span>}
      {!iconOnly && <span className={styles['label']}>{tab.label}</span>}
    </BaseTabs.Tab>
  )
}

interface RootProps {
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
function Root({
  defaultValue,
  value,
  onValueChange,
  orientation = 'horizontal',
  iconOnly = false,
  className,
  children,
}: RootProps) {
  const items = useMemo(() => {
    const result: TabItemData[] = []
    Children.forEach(children, (child) => {
      if (isValidElement(child) && child.type === Item) {
        const props = child.props as ItemProps
        result.push({
          value: props.value,
          label: props.label,
          icon: props.icon,
          disabled: props.disabled,
          content: props.children,
        })
      }
    })
    return result
  }, [children])

  const initialValue = defaultValue ?? items[0]?.value

  const contextValue = useMemo(() => ({ items }), [items])

  return (
    <TabsContext value={contextValue}>
      <BaseTabs.Root
        defaultValue={initialValue}
        value={value}
        onValueChange={onValueChange}
        orientation={orientation}
        className={clsx(
          styles['root'],
          styles[`orientation-${orientation}`],
          iconOnly && styles['iconOnly'],
          className,
        )}
      >
        <BaseTabs.List
          className={clsx(styles['list'], styles[`list-${orientation}`])}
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
              className={styles['panel']}
            >
              {tab.content}
            </BaseTabs.Panel>
          ))}
        </div>
      </BaseTabs.Root>
    </TabsContext>
  )
}

export function useTabsContext() {
  const context = use(TabsContext)
  if (!context) {
    throw new Error('useTabsContext must be used within Tabs.Root')
  }
  return context
}

export const Tabs = {
  Root,
  Item,
}

export type { RootProps as TabsRootProps, ItemProps as TabsItemProps }
