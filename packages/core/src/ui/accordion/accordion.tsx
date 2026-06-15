import type { ComponentProps } from 'react'

import { Accordion as BaseAccordion } from '@base-ui/react/accordion'

import { AccordionItem, type AccordionItemData } from './accordion-item.js'
import styles from './styles.module.css'

interface AccordionProps extends Omit<
  ComponentProps<typeof BaseAccordion.Root>,
  'children'
> {
  items: AccordionItemData[]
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
