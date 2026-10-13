import { cva } from 'cva'

import styles from './backdrop.module.css'

/** The dimmed layer behind modal popups. */
export const backdrop = cva({ base: styles['backdrop'] })
