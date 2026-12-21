'use client'

import { type ReactNode, useCallback, useState } from 'react'

import { Link } from 'fumadocs-core/link'
import { buttonVariants } from 'fumadocs-ui/components/ui/button'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from 'fumadocs-ui/components/ui/popover'
import { Check, ChevronDown, ExternalLinkIcon } from 'lucide-react'

import { cn } from '@/lib/cn'

export function ActionMenu({
  label,
  icon: triggerIcon,
  align,
  links,
}: {
  label: string
  icon?: ReactNode
  align?: 'center' | 'end'
  links: {
    title: string
    href: string
    icon?: ReactNode
    external?: boolean
    current?: boolean
  }[]
}) {
  const [open, setOpen] = useState(false)
  const close = useCallback(() => setOpen(false), [])
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        className={cn(
          buttonVariants({ color: 'secondary', size: 'sm' }),
          'gap-2',
        )}
      >
        {triggerIcon}
        {label}
        <ChevronDown className="size-3.5 text-fd-muted-foreground" />
      </PopoverTrigger>
      <PopoverContent
        align={align}
        aria-label={label}
        className="flex flex-col"
      >
        {links.map(({ title, href, icon, external, current }) => (
          <Link
            key={title}
            href={href}
            external={external}
            onClick={close}
            aria-current={current ? 'page' : undefined}
            className={cn(
              buttonVariants({ color: 'ghost' }),
              'justify-start gap-2 rounded-lg font-normal [&_svg]:size-4',
            )}
          >
            {icon}
            {title}
            {current && <Check className="ms-auto" />}
            {external && (
              <ExternalLinkIcon className="ms-auto text-fd-muted-foreground" />
            )}
          </Link>
        ))}
      </PopoverContent>
    </Popover>
  )
}
