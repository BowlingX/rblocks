import type { BaseLayoutProps } from 'fumadocs-ui/layouts/shared'

import { Logo } from '@rblocks/core/ui/layout/logo'

import { githubUrl, storybookUrl } from './site'

export function baseOptions(): BaseLayoutProps {
  return {
    nav: {
      title: <Logo size={22} title="reactive blocks" />,
    },
    links: [
      { text: 'Docs', url: '/docs', active: 'nested-url' },
      { text: 'Changelog', url: '/changelog', active: 'nested-url' },
      { text: 'Storybook', url: storybookUrl, external: true },
      { text: 'Demo', url: '/demo' },
    ],
    githubUrl,
  }
}
