'use client'

import {
  Children,
  type ReactNode,
  isValidElement,
  useCallback,
  useEffect,
  useMemo,
  useRef,
} from 'react'

import { Tabs as BaseTabs, TabsTabDataAttributes } from '@base-ui/react/tabs'
import { useControlled } from '@base-ui/utils/useControlled'
import { cx } from 'cva'

import { nearestDelta } from '#ui/canvas/geometry.js'
import { iconBox } from '#ui/shared/icon-box.js'
import { scrollFade } from '#ui/shared/scroll-fade.js'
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
  fill?: boolean
  content: ReactNode
}

interface TabTriggerProps {
  tab: TabItemData
  iconOnly: boolean
  orientation: Orientation
}

const TOOLTIP_POSITIONER = {
  horizontal: undefined,
  vertical: { side: 'right' },
} as const

function IconTabTrigger({
  tab,
  orientation,
}: Omit<TabTriggerProps, 'iconOnly'>) {
  return (
    <WithTooltip
      label={tab.label}
      positionerProps={TOOLTIP_POSITIONER[orientation]}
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

function TabTrigger({ tab, iconOnly, orientation }: TabTriggerProps) {
  if (iconOnly) return <IconTabTrigger tab={tab} orientation={orientation} />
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

const fadeClassNames = {
  horizontal: [
    scrollFade({ edge: 'inlineStart' }),
    scrollFade({ edge: 'inlineEnd' }),
  ],
  vertical: [
    scrollFade({ edge: 'blockStart' }),
    scrollFade({ edge: 'blockEnd' }),
  ],
}

// oxlint-disable-next-line unicorn/prefer-number-coercion -- lengths carry a unit
const px = (value: string) => Number.parseFloat(value) || 0

const ACTIVE_TAB_SELECTOR = `[role="tab"][${TabsTabDataAttributes.active}]`

function revealTab(list: HTMLElement, tab: HTMLElement) {
  const padding = getComputedStyle(list)
  const listRect = list.getBoundingClientRect()
  const tabRect = tab.getBoundingClientRect()
  list.scrollBy({
    left: -nearestDelta(
      tabRect.left - listRect.left - list.clientLeft,
      tabRect.width,
      px(padding.scrollPaddingLeft),
      list.clientWidth - px(padding.scrollPaddingRight),
    ),
    top: -nearestDelta(
      tabRect.top - listRect.top - list.clientTop,
      tabRect.height,
      px(padding.scrollPaddingTop),
      list.clientHeight - px(padding.scrollPaddingBottom),
    ),
  })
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
 * the `iconOnly` flag for narrow side strips. Overflowing lists scroll with
 * edge fades in `--scroll-fade-surface`.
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
          fill: props.fill,
          content: props.children,
        })
      }
    })
    return result
  }, [children])

  const [activeValue, setActiveValue] = useControlled({
    controlled: value,
    default: defaultValue ?? items[0]?.value,
    name: 'Tabs',
    state: 'value',
  })
  const handleValueChange = useCallback(
    (next: string) => {
      setActiveValue(next)
      onValueChange?.(next)
    },
    [onValueChange, setActiveValue],
  )

  const listRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const list = listRef.current
    const tab = list?.querySelector<HTMLElement>(ACTIVE_TAB_SELECTOR)
    if (list && tab) revealTab(list, tab)
  }, [activeValue])

  const [fadeStart, fadeEnd] = fadeClassNames[orientation]

  return (
    <BaseTabs.Root
      value={activeValue ?? null}
      onValueChange={handleValueChange}
      orientation={orientation}
      className={cx(
        styles['root'],
        styles[`orientation-${orientation}`],
        iconOnly && styles['iconOnly'],
        className,
      )}
    >
      <BaseTabs.List
        ref={listRef}
        className={cx(styles['list'], styles[`list-${orientation}`])}
      >
        <span aria-hidden className={fadeStart} />
        {items.map((tab) => (
          <TabTrigger
            key={tab.value}
            tab={tab}
            iconOnly={iconOnly}
            orientation={orientation}
          />
        ))}
        <BaseTabs.Indicator className={styles['indicator']} />
        <span aria-hidden className={fadeEnd} />
      </BaseTabs.List>
      <div className={styles['panels']}>
        {items.map((tab) => (
          <BaseTabs.Panel
            key={tab.value}
            value={tab.value}
            className={cx(
              styles['panel'],
              tab.padded && styles['panelPadded'],
              tab.fill && styles['panelFill'],
            )}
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
