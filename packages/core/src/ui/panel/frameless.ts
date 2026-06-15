import styles from './frameless.module.css'

/**
 * Container class that strips the border of any `Panel` inside it. Apply to
 * surfaces that already provide their own framing (dialogs, cards, popovers)
 * so nested panels don't double-border.
 */
export const framelessPanels = styles['framelessPanels']!
