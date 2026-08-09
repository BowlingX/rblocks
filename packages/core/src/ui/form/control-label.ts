import { cva } from 'cva'

import styles from './control-label.module.css'

export const controlLabel = cva({ base: styles['wrapper'] })
export const controlLabelText = cva({ base: styles['text'] })
