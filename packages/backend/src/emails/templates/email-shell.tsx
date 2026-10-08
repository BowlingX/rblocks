import type { ReactNode } from 'react'

import {
  Body,
  Button,
  Container,
  Font,
  Head,
  Heading,
  Hr,
  Html,
  Preview,
  Text,
} from 'react-email'
import { type MessageValue, useIntl } from 'react-intl'

import * as styles from './shared.js'

interface EmailShellProps {
  /** Defaults to the heading. */
  preview?: string
  heading: string
  userName: string
  buttonLabel: string
  url: string
  footerText: string
  children: ReactNode
}

export function EmailShell({
  heading,
  preview = heading,
  userName,
  buttonLabel,
  url,
  footerText,
  children,
}: EmailShellProps) {
  const intl = useIntl()
  return (
    <Html lang={intl.locale}>
      <Head>
        <Font
          fontFamily={styles.fontPrimary}
          fallbackFontFamily={styles.fontFallback}
          fontWeight={400}
          fontStyle="normal"
        />
      </Head>
      <Preview>{preview}</Preview>
      <Body style={styles.body}>
        <Container style={styles.container}>
          <Heading style={styles.heading}>{heading}</Heading>
          <Text style={styles.text}>
            {intl.formatMessage<{ readonly userName: MessageValue }>(
              { defaultMessage: 'Hi {userName},' },
              {
                userName,
              },
            )}
          </Text>
          <Text style={styles.text}>{children}</Text>
          <Button href={url} style={styles.button}>
            {buttonLabel}
          </Button>
          <Hr />
          <Text style={styles.footer}>{footerText}</Text>
        </Container>
      </Body>
    </Html>
  )
}
