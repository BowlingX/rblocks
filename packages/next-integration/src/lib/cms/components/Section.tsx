import type { SectionProps } from '../schemas/section.schema'

const backgroundStyles: Record<string, string> = {
  white: 'bg-white',
  gray: 'bg-gray-50',
  dark: 'bg-gray-900 text-white',
}

const paddingStyles: Record<string, string> = {
  none: '',
  small: 'py-8 sm:py-12',
  medium: 'py-16 sm:py-24',
  large: 'py-24 sm:py-32',
}

const maxWidthStyles: Record<string, string> = {
  narrow: 'max-w-3xl',
  medium: 'max-w-5xl',
  wide: 'max-w-7xl',
  full: 'max-w-none',
}

export function Section({
  background = 'white',
  padding = 'medium',
  maxWidth = 'wide',
  slots,
}: SectionProps) {
  return (
    <section
      className={backgroundStyles[background] ?? backgroundStyles['white']}
    >
      <div
        className={`mx-auto px-6 lg:px-8 ${paddingStyles[padding] ?? paddingStyles['medium']} ${maxWidthStyles[maxWidth] ?? maxWidthStyles['wide']}`}
      >
        {slots.children}
      </div>
    </section>
  )
}
