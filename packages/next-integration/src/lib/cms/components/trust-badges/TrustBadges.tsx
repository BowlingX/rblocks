import { useMemo } from 'react'

import type { TrustBadgesProps } from '../../schemas/trust-badges.schema'

import { BadgeIcon } from './BadgeIcon'

export function TrustBadges({
  badges,
  paddingTop,
  paddingBottom,
}: TrustBadgesProps) {
  const paddingStyle = useMemo(
    () => ({
      paddingTop: paddingTop ?? 26,
      paddingBottom: paddingBottom ?? 26,
    }),
    [paddingTop, paddingBottom],
  )
  return (
    <section className="border-b border-navy/10 bg-sand">
      <div
        className="mx-auto grid max-w-[1280px] grid-cols-[repeat(auto-fit,minmax(230px,1fr))] gap-x-10 gap-y-[22px] px-8"
        style={paddingStyle}
      >
        {badges.map((b) => (
          <div key={b.__id} className="flex items-center gap-3.5">
            <BadgeIcon name={b.icon} />
            <div>
              <div className="text-[13px] font-bold leading-[1.3] tracking-[0.04em] text-navy">
                {b.title}
              </div>
              <div className="mt-0.5 text-[12.5px] font-medium leading-[1.4] text-slate-muted">
                {b.subtitle}
              </div>
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}
