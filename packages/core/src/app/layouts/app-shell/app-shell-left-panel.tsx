'use client'

import { FileText, LayoutTemplate, ListTree, Plus, Shapes } from 'lucide-react'

import { IconButton } from '#ui/icon-button'
import { ResizableSidebar } from '#ui/layout/resizable-sidebar'
import { Tabs } from '#ui/layout/tabs'

import styles from './styles.module.css'

const EmptyTabBody = ({ message }: { message: string }) => (
  <div className={styles['emptyTab']}>{message}</div>
)

export const AppShellLeftPanel = () => {
  return (
    <ResizableSidebar
      title="Document panel"
      position="left"
      header="Document"
      headerSuffix={
        <IconButton size="sm" aria-label="Add" disabled>
          <Plus />
        </IconButton>
      }
    >
      <Tabs.Root orientation="vertical" iconOnly defaultValue="tree">
        <Tabs.Item value="tree" label="Tree" icon={<ListTree />}>
          <EmptyTabBody message="No document open." />
        </Tabs.Item>
        <Tabs.Item value="pages" label="Pages" icon={<FileText />}>
          <EmptyTabBody message="No pages yet." />
        </Tabs.Item>
        <Tabs.Item value="symbols" label="Symbols" icon={<Shapes />}>
          <EmptyTabBody message="No symbols yet." />
        </Tabs.Item>
        <Tabs.Item
          value="templates"
          label="Templates"
          icon={<LayoutTemplate />}
        >
          <EmptyTabBody message="No templates yet." />
        </Tabs.Item>
      </Tabs.Root>
    </ResizableSidebar>
  )
}
