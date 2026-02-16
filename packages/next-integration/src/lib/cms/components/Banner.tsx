import type { BannerProps } from '../schemas/banner.schema'
import styles from './banner.module.css'

export function Banner({
  text,
  backgroundColor = 'var(--banner-bg-brand)',
  textColor = 'var(--banner-text-light, #ffffff)',
  borderColor,
}: BannerProps) {
  return (
    <div
      className={`${styles.root} px-6 py-4 text-center text-sm font-medium sm:text-base`}
      style={{ backgroundColor, color: textColor, borderColor }}
    >
      {text}
    </div>
  )
}
