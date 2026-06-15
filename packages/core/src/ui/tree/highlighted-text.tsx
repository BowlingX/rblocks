import styles from './styles.module.css'

interface HighlightedTextProps {
  text: string
  highlight: string
}

export function HighlightedText({ text, highlight }: HighlightedTextProps) {
  if (!highlight || highlight.trim() === '') {
    return <>{text}</>
  }

  const normalizedHighlight = highlight.toLowerCase().trim()
  const lowerText = text.toLowerCase()
  const index = lowerText.indexOf(normalizedHighlight)

  if (index === -1) {
    return <>{text}</>
  }

  const before = text.slice(0, index)
  const match = text.slice(index, index + highlight.trim().length)
  const after = text.slice(index + highlight.trim().length)

  return (
    <>
      {before}
      <mark className={styles['highlight']}>{match}</mark>
      {after}
    </>
  )
}
