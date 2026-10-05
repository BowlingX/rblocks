import { cva } from 'cva'

import styles from './listbox-item.module.css'

export const listboxItem = cva({ base: styles['item'] })
export const listboxGroupLabel = cva({ base: styles['groupLabel'] })
export const listboxIcon = cva({ base: styles['icon'] })
export const listboxDescription = cva({ base: styles['description'] })
