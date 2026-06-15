import { cva, type VariantProps } from 'cva'

import styles from './styles.module.css'

export const surfaceBody = cva({
  base: styles['body'],
  variants: {
    gap: {
      sm: styles['gapSm'],
      md: styles['gapMd'],
      lg: styles['gapLg'],
    },
  },
})

export type SurfaceBodyProps = VariantProps<typeof surfaceBody>

export const surfaceFooter = cva({ base: styles['footer'] })

export const surfaceHeader = cva({ base: styles['header'] })

export const surfaceTitle = cva({ base: styles['headerTitle'] })
