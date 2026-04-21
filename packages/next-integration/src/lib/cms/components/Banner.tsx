import { useMemo } from 'react'

import type { BannerProps } from '../schemas/banner.schema'

import styles from './banner.module.css'

export function Banner({
  text,
  backgroundColor,
  textColor,
  borderColor,
}: BannerProps) {
  const style = useMemo(
    () => ({ backgroundColor, color: textColor, borderColor }),
    [backgroundColor, textColor, borderColor],
  )
  return (
    <div
      className={`${styles['root']} px-6 py-4 text-center text-sm font-medium sm:text-base`}
      style={style}
    >
      {text}
    </div>
  )
}
