import { Link } from 'fumadocs-core/link'
import { CodeBlock, Pre } from 'fumadocs-ui/components/codeblock'
import { buttonVariants } from 'fumadocs-ui/components/ui/button'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from 'fumadocs-ui/components/ui/collapsible'
import { ChevronDown, ChevronLeft, ChevronRight, Link2 } from 'lucide-react'

import type { TimelineEntry } from '@/lib/changelog'

import { cn } from '@/lib/cn'
import { packageLinks, packages } from '@/lib/releases'

const visiblePackages = 2
const month = new Intl.DateTimeFormat('en-US', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
})
const day = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
})

function PullCommand({
  image,
}: {
  image: NonNullable<ReturnType<typeof packageLinks>['image']>
}) {
  return (
    <CodeBlock className="mt-3 mb-0 rounded-lg">
      <Pre className="w-full px-4 pe-12 wrap-anywhere whitespace-pre-wrap">
        <code>
          <span>
            docker pull {image.name}:
            {image.url ? (
              <Link
                href={image.url}
                aria-label={`Backend container tag ${image.tag}`}
                className="release-link"
              >
                {image.tag}
              </Link>
            ) : (
              image.tag
            )}
          </span>
        </code>
      </Pre>
    </CodeBlock>
  )
}

function PackageNote({
  item,
  filtered,
}: {
  item: TimelineEntry['versions'][number]
  filtered: boolean
}) {
  const { name, version, summary } = item
  const { githubRelease, image } = packageLinks(item)
  const Heading = filtered ? 'h3' : 'h4'
  const label = (
    <span className="inline-flex items-center gap-2">
      <span className="group-focus-visible:release-link hover:in-[a]:release-link">
        {packages[name]}
      </span>
      <code className="rounded-md border bg-fd-secondary px-1.5 py-1 text-xs font-normal text-fd-muted-foreground tabular-nums">
        {version}
      </code>
    </span>
  )

  return (
    <div>
      <Heading className="mb-1 text-sm font-semibold">
        {githubRelease ? (
          <Link
            href={githubRelease}
            className="group inline-flex rounded-md focus-visible:ring-2 focus-visible:ring-fd-ring"
            aria-label={`${packages[name]} ${version} release on GitHub`}
          >
            {label}
          </Link>
        ) : (
          label
        )}
      </Heading>
      <p className="text-[0.9375rem] leading-relaxed text-fd-foreground/80">
        {summary}
      </p>
      {image && <PullCommand image={image} />}
    </div>
  )
}

function ChangelogItem({
  entry,
  filtered,
}: {
  entry: TimelineEntry
  filtered: boolean
}) {
  const { id, href, date, title, versions } = entry
  const extra = versions.length - visiblePackages
  const notes = versions.map((item) => (
    <PackageNote key={item.name} item={item} filtered={filtered} />
  ))
  return (
    <li id={id} className="scroll-mt-32 pb-10 last:pb-0">
      <Link
        href={href}
        className="group relative mb-1 inline-flex items-center gap-2 text-xs font-medium text-fd-primary tabular-nums"
      >
        <span className="absolute -inset-s-4 top-1/2 size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-fd-primary sm:-inset-s-6 rtl:translate-x-1/2" />
        <time dateTime={date.toISOString()}>{day.format(date)}</time>
        <Link2
          size={14}
          className="opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100"
        />
      </Link>
      {!filtered && (
        <h3 className="mb-2 text-lg font-semibold tracking-tight text-balance">
          {title}
        </h3>
      )}
      <div className="space-y-4">
        {notes.slice(0, visiblePackages)}
        {extra > 0 && (
          <Collapsible>
            <CollapsibleTrigger
              className={cn(
                buttonVariants({ color: 'secondary', size: 'sm' }),
                'group gap-2',
              )}
            >
              <ChevronDown className="size-3.5 text-fd-muted-foreground transition-transform group-data-panel-open:rotate-180" />
              <span className="group-data-panel-open:hidden">
                {extra} more {extra === 1 ? 'package' : 'packages'}
              </span>
              <span className="hidden group-data-panel-open:inline">
                Show fewer packages
              </span>
            </CollapsibleTrigger>
            <CollapsibleContent hiddenUntilFound>
              <div className="space-y-4 pt-4">
                {notes.slice(visiblePackages)}
              </div>
            </CollapsibleContent>
          </Collapsible>
        )}
      </div>
    </li>
  )
}

export function ChangelogTimeline({
  entries,
  filtered,
}: {
  entries: TimelineEntry[]
  filtered: boolean
}) {
  const months = Map.groupBy(entries, (entry) => month.format(entry.date))
  return (
    <div className="flex flex-col gap-8">
      {Array.from(months, ([label, items]) => (
        <section key={label}>
          <h2 className="sticky top-14 z-10 bg-fd-background/80 py-4 text-sm font-medium text-fd-muted-foreground backdrop-blur-sm">
            {label}
          </h2>
          <ol className="ms-2 border-s ps-4 sm:ms-3 sm:ps-6">
            {items.map((entry) => (
              <ChangelogItem key={entry.id} entry={entry} filtered={filtered} />
            ))}
          </ol>
        </section>
      ))}
    </div>
  )
}

export function ChangelogPagination({
  newer,
  older,
}: {
  newer?: string
  older?: string
}) {
  const button = cn(buttonVariants({ color: 'secondary' }), 'gap-1.5')
  return (
    <nav aria-label="Changelog pages" className="mt-10 flex empty:hidden">
      {newer && (
        <Link href={newer} className={button}>
          <ChevronLeft className="size-4 rtl:rotate-180" /> Newer
        </Link>
      )}
      {older && (
        <Link href={older} className={cn(button, 'ms-auto')}>
          Older <ChevronRight className="size-4 rtl:rotate-180" />
        </Link>
      )}
    </nav>
  )
}
