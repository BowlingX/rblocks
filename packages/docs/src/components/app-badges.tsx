import { Link } from 'fumadocs-core/link'
import { Laptop, TabletSmartphone } from 'lucide-react'

const TESTFLIGHT_URL = 'https://testflight.apple.com/join/64MnPn97'

const badges = [
  { devices: 'iPhone and iPad', Icon: TabletSmartphone },
  { devices: 'Mac', Icon: Laptop },
]

/** Links to the beta of the native editor; Apple's own badges are for apps that are in the App Store. */
export function AppBadges() {
  return (
    <div className="not-prose mt-4 flex flex-wrap gap-3">
      {badges.map(({ devices, Icon }) => (
        <Link
          key={devices}
          href={TESTFLIGHT_URL}
          className="flex h-11 items-center gap-2 rounded-lg border border-neutral-500 bg-black px-2.5 text-white transition-colors hover:bg-neutral-800"
        >
          <Icon className="size-5.5" strokeWidth={1.75} />
          <span className="flex flex-col">
            <span className="text-[0.625rem] leading-3">
              Available on TestFlight
            </span>{' '}
            <span className="text-base leading-4.5 font-semibold tracking-tight">
              {devices}
            </span>
          </span>
        </Link>
      ))}
    </div>
  )
}
