'use client';

import { Tabs as BaseTabs } from '@base-ui/react/tabs';
import clsx from 'clsx';
import {
  Children,
  createContext,
  isValidElement,
  type ReactElement,
  type ReactNode,
  use,
  useMemo,
} from 'react';
import styles from './styles.module.css';

// =============================================================================
// Types
// =============================================================================

interface TabItemData {
  value: string;
  label: ReactNode;
  icon?: ReactNode;
  disabled?: boolean;
  content: ReactNode;
}

// =============================================================================
// Context
// =============================================================================

const TabsContext = createContext<{ items: TabItemData[] } | null>(null);

// =============================================================================
// Item - Individual tab definition
// =============================================================================

interface ItemProps {
  /** Unique identifier for the tab */
  value: string;
  /** Label displayed in the tab trigger */
  label: ReactNode;
  /** Whether the tab is disabled */
  disabled?: boolean;
  /** Optional icon before the label */
  icon?: ReactNode;
  /** Content rendered when tab is active */
  children: ReactNode;
}

/**
 * Tabs.Item defines a single tab with its trigger label and panel content.
 * Must be a direct child of Tabs.Root.
 */
function Item(_props: ItemProps): ReactElement | null {
  // This component doesn't render anything directly - it's used as a data source
  // by Tabs.Root which extracts props from children
  return null;
}

// =============================================================================
// Root - Container that renders tabs from Item children
// =============================================================================

interface RootProps {
  /** Default active tab value */
  defaultValue?: string;
  /** Controlled active tab value */
  value?: string;
  /** Callback when active tab changes */
  onValueChange?: (value: string) => void;
  /** Additional class name */
  className?: string;
  /** Tabs.Item children */
  children: ReactNode;
}

/**
 * Tabs.Root renders a tabbed interface from Tabs.Item children.
 */
function Root({
  defaultValue,
  value,
  onValueChange,
  className,
  children,
}: RootProps) {
  // Extract tab data from Item children
  const items = useMemo(() => {
    const result: TabItemData[] = [];
    Children.forEach(children, (child) => {
      if (isValidElement(child) && child.type === Item) {
        const props = child.props as ItemProps;
        result.push({
          value: props.value,
          label: props.label,
          icon: props.icon,
          disabled: props.disabled,
          content: props.children,
        });
      }
    });
    return result;
  }, [children]);

  const initialValue = defaultValue ?? items[0]?.value;

  const contextValue = useMemo(() => ({ items }), [items]);

  return (
    <TabsContext value={contextValue}>
      <BaseTabs.Root
        defaultValue={initialValue}
        value={value}
        onValueChange={onValueChange}
        className={clsx(styles.root, className)}
      >
        <BaseTabs.List className={styles.list}>
          {items.map((tab) => (
            <BaseTabs.Tab
              key={tab.value}
              value={tab.value}
              disabled={tab.disabled}
              className={styles.tab}
            >
              {tab.icon && <span className={styles.icon}>{tab.icon}</span>}
              {tab.label}
            </BaseTabs.Tab>
          ))}
          <BaseTabs.Indicator className={styles.indicator} />
        </BaseTabs.List>
        {items.map((tab) => (
          <BaseTabs.Panel
            key={tab.value}
            value={tab.value}
            className={styles.panel}
          >
            {tab.content}
          </BaseTabs.Panel>
        ))}
      </BaseTabs.Root>
    </TabsContext>
  );
}

// =============================================================================
// Hook
// =============================================================================

export function useTabsContext() {
  const context = use(TabsContext);
  if (!context) {
    throw new Error('useTabsContext must be used within Tabs.Root');
  }
  return context;
}

// =============================================================================
// Compound Component Export
// =============================================================================

export const Tabs = {
  Root,
  Item,
};

export type { RootProps as TabsRootProps, ItemProps as TabsItemProps };
