import { cva } from 'cva'

import styles from './segmented-track.module.css'

/** The inset track holding the segments of a toggle group or segmented nav. */
export const segmentedTrack = cva({ base: styles['track'] })
