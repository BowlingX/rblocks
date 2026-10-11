import { type ComponentProps, useState } from 'react'

import preview from '#.storybook/preview'

import { SegmentedNav } from './index.js'

const sections = ['Canvas', 'CMS'] as const

const DemoAnchor = ({ children, ...props }: ComponentProps<'a'>) => (
  <a {...props}>{children}</a>
)

function Demo() {
  const [active, setActive] = useState<string>(sections[0])
  return (
    <SegmentedNav.Root label="Sections">
      {sections.map((section) => (
        <SegmentedNav.Link
          key={section}
          active={active === section}
          render={
            <DemoAnchor
              href={`#${section}`}
              onClick={(event) => {
                event.preventDefault()
                setActive(section)
              }}
            />
          }
        >
          {section}
        </SegmentedNav.Link>
      ))}
    </SegmentedNav.Root>
  )
}

/** Links between the sections of an app; the active one carries `aria-current="page"`. Pass a router link as `render`. */
const meta = preview.meta({
  title: 'UI/Layout/SegmentedNav',
  render: () => <Demo />,
})

export const Default = meta.story({})
