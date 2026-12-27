import type { ComponentProps } from 'react'

import { slotFixture } from '@rblocks/core/internal/cms/renderer/slot-fixture.js'
import * as Twoslash from 'fumadocs-twoslash/ui'
import { CodeBlock, Pre } from 'fumadocs-ui/components/codeblock'

import { cn } from '@/lib/cn'

import { Button } from './button'
import HeroCode from './hero-code.mdx'
import { heroProps } from './hero-content'
import { Hero } from './hero-snippet'
import { WiringStory } from './wiring-story'
import styles from './wiring-story.module.css'

const snippetViewport = { className: styles['viewport'] }
const typeViewport = { className: 'p-0' }

/** The snippet gets a title; a type that Twoslash prints is already in a frame of its own. */
function SnippetPre({ children, ...props }: ComponentProps<'pre'>) {
  return props.className?.split(' ').includes('twoslash') ? (
    <CodeBlock {...props} title="hero.tsx" viewportProps={snippetViewport}>
      <Pre>{children}</Pre>
    </CodeBlock>
  ) : (
    <CodeBlock
      {...props}
      allowCopy={false}
      className={cn(
        props.className,
        'my-0 rounded-none border-0 bg-transparent',
      )}
      viewportProps={typeViewport}
    >
      <Pre className={cn('w-auto whitespace-pre-wrap', styles['type'])}>
        {children}
      </Pre>
    </CodeBlock>
  )
}

const heroSlots = {
  actions: slotFixture('actions', [
    <Button key="reserve" label="Reserve a seat" />,
  ]),
}

const components = { ...Twoslash, pre: SnippetPre }

/** How a developer defines a component: the snippet on display is the one that generates the form and renders the hero. */
export function Wiring() {
  return (
    <WiringStory
      code={<HeroCode components={components} />}
      hero={<Hero {...heroProps} slots={heroSlots} />}
    />
  )
}
