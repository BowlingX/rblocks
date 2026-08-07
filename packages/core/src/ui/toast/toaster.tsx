'use client'

import type { ComponentProps } from 'react'

import { Toast as BaseToast } from '@base-ui/react/toast'
import { X } from 'lucide-react'
import { useIntl } from 'react-intl'

import styles from './styles.module.css'
import { Action, Close } from './toast-close.js'
import { Content, Description, Title } from './toast-content.js'
import { Portal } from './toast-portal.js'
import { Root } from './toast-root.js'
import { Viewport } from './toast-viewport.js'
import { messages } from './toaster.lang.js'

export function Toaster(props: ComponentProps<typeof Viewport>) {
  const intl = useIntl()
  const { toasts } = BaseToast.useToastManager()
  return (
    <Portal>
      <Viewport {...props}>
        {toasts.map((toast) => (
          <Root key={toast.id} toast={toast}>
            <Content>
              <div className={styles['body']}>
                <div className={styles['text']}>
                  <Title />
                  <Description />
                </div>
                <Close aria-label={intl.formatMessage(messages.dismiss)}>
                  <X />
                </Close>
              </div>
              {toast.actionProps ? <Action /> : null}
            </Content>
          </Root>
        ))}
      </Viewport>
    </Portal>
  )
}
