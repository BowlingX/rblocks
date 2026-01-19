import { Accordion as BaseAccordion } from '@base-ui/react/accordion';
import { ChevronRight } from '@untitledui/icons/ChevronRight';
import type { ComponentProps, ReactNode } from 'react';
import styles from './styles.module.css';

export interface AccordionItemData {
  value: string;
  title: ReactNode;
  children: ReactNode;
  disabled?: boolean;
  /** Optional content to display at the end of the header (e.g., icon button) */
  suffix?: ReactNode;
}

interface AccordionProps
  extends Omit<ComponentProps<typeof BaseAccordion.Root>, 'children'> {
  items: AccordionItemData[];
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
      className={styles.item}
      disabled={disabled}
    >
      <div className={styles.headerWrapper}>
        <BaseAccordion.Header className={styles.header}>
          <BaseAccordion.Trigger className={styles.trigger}>
            <ChevronRight className={styles.triggerIcon} />
            <span className={styles.triggerTitle}>{title}</span>
          </BaseAccordion.Trigger>
        </BaseAccordion.Header>
        {suffix && <div className={styles.suffix}>{suffix}</div>}
      </div>
      <BaseAccordion.Panel className={styles.panel}>
        <div className={styles.content}>{children}</div>
      </BaseAccordion.Panel>
    </BaseAccordion.Item>
  );
}

export default function Accordion({ items, ...rest }: AccordionProps) {
  return (
    <BaseAccordion.Root className={styles.accordion} {...rest}>
      {items.map((item) => (
        <AccordionItem key={item.value} {...item} />
      ))}
    </BaseAccordion.Root>
  );
}
