'use client';

import { Tabs as BaseTabs } from '@base-ui/react/tabs';
import clsx from 'clsx';
import type { ReactNode } from 'react';
import styles from './styles.module.css';

interface TabItem {
  /** Unique identifier for the tab */
  value: string;
  /** Label displayed in the tab trigger */
  label: ReactNode;
  /** Content rendered when tab is active */
  content: ReactNode;
  /** Whether the tab is disabled */
  disabled?: boolean;
  /** Optional icon before the label */
  icon?: ReactNode;
}

interface TabsProps {
  /** Array of tab items */
  tabs: TabItem[];
  /** Default active tab value */
  defaultValue?: string;
  /** Controlled active tab value */
  value?: string;
  /** Callback when active tab changes */
  onValueChange?: (value: string) => void;
  /** Additional class name */
  className?: string;
}

function Tabs({
  tabs,
  defaultValue,
  value,
  onValueChange,
  className,
}: TabsProps) {
  const initialValue = defaultValue ?? tabs[0]?.value;

  return (
    <BaseTabs.Root
      defaultValue={initialValue}
      value={value}
      onValueChange={onValueChange}
      className={clsx(styles.root, className)}
    >
      <BaseTabs.List className={styles.list}>
        {tabs.map((tab) => (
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
      {tabs.map((tab) => (
        <BaseTabs.Panel
          key={tab.value}
          value={tab.value}
          className={styles.panel}
        >
          {tab.content}
        </BaseTabs.Panel>
      ))}
    </BaseTabs.Root>
  );
}

export default Tabs;
export { Tabs, type TabsProps, type TabItem };
