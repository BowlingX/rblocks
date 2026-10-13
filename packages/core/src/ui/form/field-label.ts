import { cva } from 'cva'

import styles from './field-label.module.css'

export const fieldLabel = cva({ base: styles['label'] })
export const fieldLabelText = cva({ base: styles['text'] })
