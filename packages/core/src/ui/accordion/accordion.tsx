import type { ComponentProps, ReactNode } from 'react'

import { Accordion as BaseAccordion } from '@base-ui/react/accordion'
import { clsx } from 'clsx'
import { ChevronRight } from 'lucide-react'

import baseStyles from '../shared/collapsible-base.module.css'
import styles from './styles.module.css'

export interface AccordionItemData {
  value: string
  title: ReactNode
  children: ReactNode
  disabled?: boolean
  /** Optional content to display at the end of the header (e.g., icon button) */
  suffix?: ReactNode
}

interface AccordionProps extends Omit<
  ComponentProps<typeof BaseAccordion.Root>,
  'children'
> {
  items: AccordionItemData[]
}

export function AccordionItem({
  value,
  title,
  children,
  disabled,
  suffix,
}: AccordionItemData) {
  return (
    <BaseAccordion.Item
      value={value}
      className={baseStyles['root']}
      disabled={disabled}
    >
      <div className={baseStyles['triggerWrapper']}>
        <BaseAccordion.Header className={styles['header']}>
          <BaseAccordion.Trigger
            className={clsx(baseStyles['trigger'], styles['trigger'])}
          >
            <ChevronRight
              className={clsx(baseStyles['triggerIcon'], styles['triggerIcon'])}
            />
            <span className={baseStyles['triggerTitle']}>{title}</span>
          </BaseAccordion.Trigger>
        </BaseAccordion.Header>
        {suffix && <div className={baseStyles['suffix']}>{suffix}</div>}
      </div>
      <BaseAccordion.Panel
        className={clsx(baseStyles['panel'], styles['panel'])}
      >
        <div className={baseStyles['content']}>{children}</div>
      </BaseAccordion.Panel>
    </BaseAccordion.Item>
  )
}

export function Accordion({ items, ...rest }: AccordionProps) {
  return (
    <BaseAccordion.Root className={styles['accordion']} {...rest}>
      {items.map((item) => (
        <AccordionItem key={item.value} {...item} />
      ))}
    </BaseAccordion.Root>
  )
}
