'use client'

import { Component, type ErrorInfo, type ReactNode } from 'react'

import { FormattedMessage, useIntl } from 'react-intl'

import { Alert } from '#ui/alert'
import { errorDetailsText } from '#ui/error-details'
import { ThemeProvider } from '#ui/theme'
import { failureMessage } from '#utils/failure-message.js'

import type { RegisterRenderError } from './context.js'

import styles from '../renderer.module.css'
import { messages } from './node-error-boundary.lang.js'

interface NodeErrorBoundaryProps {
  nodeId: string
  label: string
  /** A new value renders the component again, e.g. once its props were edited. */
  resetKey: unknown
  registerRenderError?: RegisterRenderError
  children: ReactNode
}

interface NodeErrorBoundaryState {
  message: string | null
  resetKey: unknown
}

/** Keeps a component that throws while rendering on the editor canvas, so its node stays selectable and editable. */
export class NodeErrorBoundary extends Component<
  NodeErrorBoundaryProps,
  NodeErrorBoundaryState
> {
  state: NodeErrorBoundaryState = {
    message: null,
    resetKey: this.props.resetKey,
  }

  private registration: { details: string; unregister: () => void } | null =
    null

  static getDerivedStateFromError(error: unknown) {
    return {
      message: failureMessage(error),
    }
  }

  static getDerivedStateFromProps(
    props: NodeErrorBoundaryProps,
    state: NodeErrorBoundaryState,
  ) {
    return props.resetKey === state.resetKey
      ? null
      : { message: null, resetKey: props.resetKey }
  }

  componentDidCatch(error: unknown, info: ErrorInfo) {
    const { nodeId, registerRenderError } = this.props
    if (!registerRenderError) return
    const details = errorDetailsText(error, info.componentStack)
    if (this.registration?.details === details) return
    this.releaseRenderError()
    this.registration = {
      details,
      unregister: registerRenderError(nodeId, details),
    }
  }

  componentDidUpdate() {
    if (this.state.message === null) this.releaseRenderError()
  }

  componentWillUnmount() {
    this.releaseRenderError()
  }

  private releaseRenderError() {
    this.registration?.unregister()
    this.registration = null
  }

  render() {
    const { message } = this.state
    if (message === null) return this.props.children
    return <NodeRenderError label={this.props.label} message={message} />
  }
}

function NodeRenderError({
  label,
  message,
}: {
  label: string
  message: string
}) {
  const intl = useIntl()
  return (
    <ThemeProvider>
      <Alert
        variant="destructive"
        title={intl.formatMessage(messages.title, { label })}
      >
        <FormattedMessage {...messages.hint} />
        <code className={styles['errorMessage']}>{message}</code>
      </Alert>
    </ThemeProvider>
  )
}
