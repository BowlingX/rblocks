import {
  Award,
  CalendarCheck,
  Check,
  CreditCard,
  Heart,
  Home,
  Lock,
  ShieldCheck,
  Star,
  type LucideIcon,
} from 'lucide-react'

const ICONS: Record<string, LucideIcon> = {
  check: Check,
  shield: ShieldCheck,
  lock: Lock,
  card: CreditCard,
  calendar: CalendarCheck,
  home: Home,
  star: Star,
  heart: Heart,
  award: Award,
}

export function BadgeIcon({ name }: { name: string }) {
  const Icon = ICONS[name] ?? Check
  return (
    <span className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-full border border-gold text-navy">
      <Icon size={18} strokeWidth={1.5} />
    </span>
  )
}
