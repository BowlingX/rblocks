import { Accordion as BaseAccordion } from '@base-ui/react/accordion'
import { PlusIcon } from '@heroicons/react/24/solid'
import { ComponentProps, ReactNode } from 'react'
import styles from './styles.module.css'

export interface AccordionItemData {
  value: string
  title: ReactNode
  children: ReactNode
  disabled?: boolean
}

interface AccordionProps
  extends Omit<ComponentProps<typeof BaseAccordion.Root>, 'children'> {
  items: AccordionItemData[]
}

export function AccordionItem({
  value,
  title,
  children,
  disabled,
}: AccordionItemData) {
  return (
    <BaseAccordion.Item
      value={value}
      className={styles.item}
      disabled={disabled}
    >
      <BaseAccordion.Header className={styles.header}>
        <BaseAccordion.Trigger className={styles.trigger}>
          <span className={styles.triggerTitle}>{title}</span>
          <PlusIcon className={styles.triggerIcon} />
        </BaseAccordion.Trigger>
      </BaseAccordion.Header>
      <BaseAccordion.Panel className={styles.panel}>
        <div className={styles.content}>{children}</div>
      </BaseAccordion.Panel>
    </BaseAccordion.Item>
  )
}

export default function Accordion({ items, ...rest }: AccordionProps) {
  return (
    <BaseAccordion.Root className={styles.accordion} {...rest}>
      {items.map((item) => (
        <AccordionItem key={item.value} {...item} />
      ))}
    </BaseAccordion.Root>
  )
}
