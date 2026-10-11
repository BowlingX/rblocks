import { cva } from 'cva'

import styles from './backdrop.module.css'

/** The dimmed layer behind modal popups, fading with Base UI's starting and ending styles. */
export const backdrop = cva({ base: styles['backdrop'] })
