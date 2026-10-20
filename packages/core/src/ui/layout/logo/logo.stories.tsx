import preview from '#.storybook/preview'

import { AppIcon } from './app-icon.js'
import { LogoLockup } from './logo-lockup.js'
import { Logo } from './logo.js'

/**
 * The rblocks mark. Takes `--blocks-logo-mark` — lime, cobalt or ink/paper
 * depending on the colour scheme. Override with the `color` prop.
 */
const meta = preview.meta({
  title: 'UI/Layout/Logo',
  component: Logo,
})

export const Default = meta.story({
  args: { size: 96 },
})

/** The uncut alternate, for sizes below 16px. */
export const Solid = meta.story({
  args: { size: 96, variant: 'solid' },
})

/** Approved colourways. */
export const Colourways = meta.story({
  render: () => (
    <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem' }}>
      <Logo size={64} />
      <Logo size={64} color="#2B4BFF" />
      <Logo size={64} color="#111111" />
      <Logo size={64} color="currentColor" />
    </div>
  ),
})

/** The mark holds down to 16px; below that the uncut alternate takes over. */
export const Sizes = meta.story({
  render: () => (
    <div style={{ display: 'flex', alignItems: 'flex-end', gap: '1.5rem' }}>
      <Logo size={38} />
      <Logo size={24} />
      <Logo size={16} />
      <Logo size={12} variant="solid" />
    </div>
  ),
})

/** The installable app icon. */
export const AppIcons = meta.story({
  render: () => (
    <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem' }}>
      <AppIcon size={96} />
      <AppIcon size={96} background="#C6F600" color="#111111" />
      <AppIcon size={96} background="#2B4BFF" color="#FFFFFF" />
    </div>
  ),
})

/** The mark composed with the wordmark: horizontal by default, stacked for square placements. */
export const Lockups = meta.story({
  render: () => (
    <div style={{ display: 'flex', alignItems: 'center', gap: '3rem' }}>
      <LogoLockup height={42} />
      <LogoLockup height={96} orientation="stacked" />
    </div>
  ),
})

/** The lockup in other colourways; `currentColor` gives the single-colour lockup. */
export const LockupColourways = meta.story({
  render: () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <LogoLockup height={32} color="#2B4BFF" />
      <LogoLockup height={32} color="currentColor" />
      <LogoLockup height={20} />
    </div>
  ),
})
