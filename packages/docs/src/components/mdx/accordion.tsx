import type { ReactNode } from 'react'

import {
  AccordionContent,
  AccordionHeader,
  AccordionItem,
  AccordionTrigger,
} from 'fumadocs-ui/components/ui/accordion'

interface AccordionProps {
  title: string
  children: ReactNode
}

/** The Fumadocs accordion with a title that is a section of the page instead of an h3. */
export function Accordion({ title, children }: AccordionProps) {
  const heading = (
    <h2>
      <AccordionTrigger>{title}</AccordionTrigger>
    </h2>
  )
  return (
    <AccordionItem value={title}>
      <AccordionHeader render={heading} />
      <AccordionContent hiddenUntilFound>
        <div className="prose-no-margin px-4 pb-2 text-[0.9375rem]">
          {children}
        </div>
      </AccordionContent>
    </AccordionItem>
  )
}
