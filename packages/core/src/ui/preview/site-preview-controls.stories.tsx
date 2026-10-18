import { type FormEvent, useCallback, useState } from 'react'

import { http, HttpResponse } from 'msw'
import {
  expect,
  fireEvent,
  fn,
  userEvent,
  waitFor,
  within,
} from 'storybook/test'

import type { PreviewContext, PreviewDocumentInfo } from '#preview'

import preview from '#.storybook/preview'
import {
  dateTimeLocalInputToIso,
  isoToDateTimeLocalInput,
} from '#utils/format-datetime.js'

import { PreviewDocument, PreviewProvider } from '../../preview/client/index.js'
import {
  PreviewControls,
  type PreviewControlsProps,
} from './site-preview-controls.js'

const submitted = fn()

function submittedContext(
  data: Record<string, FormDataEntryValue>,
): PreviewContext {
  return {
    at: String(data['at']) || null,
    variants:
      data['previewMode'] === 'variant' ? [String(data['variant'])] : [],
  }
}

function selectedDocument(
  document: PreviewDocumentInfo | undefined,
  variantId: string | undefined,
) {
  if (!document || !variantId) return document
  return {
    ...document,
    variantId,
    variantName: document.variants.find(({ id }) => id === variantId)!.name,
  }
}

/** The form contract is handled locally so applying settings or exiting never navigates away from Storybook. */
function Demo(
  props: PreviewControlsProps & { document?: PreviewDocumentInfo },
) {
  const [context, setContext] = useState(props.context)
  const [document, setDocument] = useState(props.document)
  const [lastAction, setLastAction] = useState('')
  const submit = useCallback((event: FormEvent<HTMLDivElement>) => {
    event.preventDefault()
    const data = Object.fromEntries(
      new FormData(event.target as HTMLFormElement),
    )
    submitted(data)
    setLastAction(JSON.stringify(data))
    if (data['action'] === 'settings') {
      const next = submittedContext(data)
      setContext(next)
      setDocument((current) => selectedDocument(current, next.variants[0]))
    }
  }, [])
  return (
    <div onSubmitCapture={submit}>
      <h2>A public page</h2>
      <p>
        The controls bring their own UI kit theme, portal root and translations.
      </p>
      <output aria-label="Submitted preview action">{lastAction}</output>
      <PreviewProvider>
        {document ? <PreviewDocument document={document} /> : null}
        <PreviewControls {...props} context={context} />
      </PreviewProvider>
    </div>
  )
}

const defaultArgs: PreviewControlsProps = {
  action: '/api/rblocks/preview',
  context: { at: null, variants: [] },
  position: 'bottom-right',
  locale: 'en',
}

const meta = preview.meta({
  title: 'UI/Preview/SitePreviewControls',
  component: PreviewControls,
  parameters: { layout: 'fullscreen' },
  args: defaultArgs,
  argTypes: {
    position: {
      control: 'inline-radio',
      options: ['top-left', 'top-right', 'bottom-left', 'bottom-right'],
    },
  },
  render: (args: PreviewControlsProps) => <Demo {...args} />,
})

async function openPreviewControls(canvasElement: HTMLElement) {
  const canvas = within(canvasElement)
  const body = within(canvasElement.ownerDocument.body)
  await userEvent.click(
    await canvas.findByRole('button', { name: 'Draft preview' }),
  )
  const dialog = within(
    await body.findByRole('dialog', { name: 'Draft preview' }),
  )
  return { canvas, body, dialog }
}

export const Default = meta.story({
  play: async ({ canvasElement }) => {
    submitted.mockClear()
    const { canvas, body, dialog } = await openPreviewControls(canvasElement)
    await userEvent.click(dialog.getByRole('combobox', { name: 'Selection' }))
    await userEvent.click(
      await body.findByRole('option', { name: 'Simulate Date' }),
    )
    await fireEvent.change(dialog.getByLabelText('Simulated date and time'), {
      target: { value: '2031-01-15T12:00' },
    })
    await userEvent.click(dialog.getByRole('button', { name: 'Apply' }))
    expect(submitted).toHaveBeenLastCalledWith(
      expect.objectContaining({
        action: 'settings',
        at: dateTimeLocalInputToIso('2031-01-15T12:00'),
      }),
    )
    await userEvent.click(dialog.getByRole('button', { name: 'Clear' }))
    await userEvent.click(dialog.getByRole('button', { name: 'Apply' }))
    expect(submitted).toHaveBeenLastCalledWith(
      expect.objectContaining({ action: 'settings', at: '' }),
    )
    await userEvent.keyboard('{Escape}')
    await waitFor(() =>
      expect(
        canvas.getByRole('button', { name: 'Draft preview' }),
      ).toHaveFocus(),
    )
  },
})

const document: PreviewDocumentInfo = {
  documentId: '20000000-0000-4000-8000-000000000001',
  variantId: '10000000-0000-4000-8000-000000000001',
  variantName: 'Early booking 2026',
  variants: [
    { id: '10000000-0000-4000-8000-000000000001', name: 'Early booking 2026' },
    { id: '10000000-0000-4000-8000-000000000002', name: 'Summer' },
  ],
}

export const PinnedVariant = meta.story({
  args: { context: { at: null, variants: [document.variantId] } },
  render: (args) => <Demo {...args} document={document} />,
  play: async ({ canvasElement }) => {
    submitted.mockClear()
    const body = within(canvasElement.ownerDocument.body)
    await userEvent.click(
      await within(canvasElement).findByRole('button', {
        name: /Draft preview · Early booking/u,
      }),
    )
    const dialog = within(
      await body.findByRole('dialog', { name: 'Draft preview' }),
    )
    await waitFor(() =>
      expect(dialog.getByText('Pinned for this document')).toBeVisible(),
    )
    expect(
      dialog.getByRole('combobox', { name: 'Selection' }),
    ).toHaveTextContent('Specific')
    await userEvent.click(dialog.getByRole('combobox', { name: 'Variant' }))
    await userEvent.click(await body.findByRole('option', { name: 'Summer' }))
    await userEvent.click(dialog.getByRole('button', { name: 'Apply' }))
    expect(submitted).toHaveBeenLastCalledWith(
      expect.objectContaining({
        previewMode: 'variant',
        documentId: document.documentId,
        variant: document.variants[1]!.id,
      }),
    )
  },
})

export const PinOnAnotherPage = meta.story({
  args: { context: { at: null, variants: [document.variantId] } },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await userEvent.click(
      await within(canvasElement).findByRole('button', {
        name: 'Draft preview',
      }),
    )
    const dialog = within(
      await body.findByRole('dialog', { name: 'Draft preview' }),
    )
    await waitFor(() =>
      expect(
        dialog.getByText(
          'Variant pins are saved for other documents. They do not override this page’s selection.',
        ),
      ).toBeVisible(),
    )
    expect(dialog.queryByRole('combobox', { name: 'Variant' })).toBeNull()
    expect(
      dialog.getByRole('combobox', { name: 'Selection' }),
    ).toHaveTextContent('Auto')
  },
})

export const SimulatedTime = meta.story({
  args: { context: { at: '2031-01-15T12:00:00.000Z', variants: [] } },
  play: async ({ canvasElement }) => {
    await userEvent.click(
      await within(canvasElement).findByRole('button', {
        name: 'Draft preview',
      }),
    )
    const dialog = await within(canvasElement.ownerDocument.body).findByRole(
      'dialog',
      { name: 'Draft preview' },
    )
    expect(
      within(dialog).getByLabelText('Simulated date and time'),
    ).toHaveValue(isoToDateTimeLocalInput('2031-01-15T12:00:00.000Z'))
    await fireEvent.change(
      within(dialog).getByLabelText('Simulated date and time'),
      {
        target: { value: '2032-02-16T13:00' },
      },
    )
    await userEvent.click(
      within(canvasElement).getByRole('button', { name: 'Draft preview' }),
    )
    // Reopen immediately, without waiting for the closing animation to unmount the form.
    await userEvent.click(
      within(canvasElement).getByRole('button', { name: 'Draft preview' }),
    )
    const reopened = await within(canvasElement.ownerDocument.body).findByRole(
      'dialog',
      { name: 'Draft preview' },
    )
    expect(
      within(reopened).getByLabelText('Simulated date and time'),
    ).toHaveValue(isoToDateTimeLocalInput('2031-01-15T12:00:00.000Z'))
  },
})

export const Expired = meta.story({
  args: { context: null },
  play: async ({ canvasElement }) => {
    submitted.mockClear()
    await userEvent.click(
      await within(canvasElement).findByRole('button', {
        name: 'Preview expired',
      }),
    )
    const dialog = within(
      await within(canvasElement.ownerDocument.body).findByRole('dialog', {
        name: 'Preview expired',
      }),
    )
    expect(dialog.queryByLabelText('Simulated date and time')).toBeNull()
    await waitFor(() =>
      expect(
        dialog.getByText('Open preview again from the editor.'),
      ).toBeVisible(),
    )
    await userEvent.click(dialog.getByRole('button', { name: 'Exit preview' }))
    expect(submitted).toHaveBeenLastCalledWith(
      expect.objectContaining({ action: 'exit' }),
    )
  },
})

/** Apply encounters an expired token, then the editor login cannot renew it. Edits remain available. */
export const RenewalFailed = meta.story({
  args: {
    authUrl: 'https://preview-auth.example/api/auth',
    context: { at: '2031-01-15T12:00:00.000Z', variants: [] },
  },
  render: (args) => <PreviewControls {...args} />,
  beforeEach({ msw }) {
    msw.use(
      http.post(
        '*/api/rblocks/preview',
        () => new HttpResponse(null, { status: 401 }),
      ),
      http.post(
        'https://preview-auth.example/api/auth/preview-token',
        () => new HttpResponse(null, { status: 401 }),
      ),
    )
  },
  play: async ({ canvasElement }) => {
    const { dialog } = await openPreviewControls(canvasElement)
    const input = dialog.getByLabelText('Simulated date and time')
    await fireEvent.change(input, { target: { value: '2032-02-16T13:00' } })
    await userEvent.click(dialog.getByRole('button', { name: 'Apply' }))
    expect(await dialog.findByRole('alert')).toHaveTextContent(
      'Could not renew preview access. Sign in to the editor, then try Apply again.',
    )
    expect(input).toHaveValue('2032-02-16T13:00')
    expect(dialog.getByRole('button', { name: 'Apply' })).toBeEnabled()
    expect(dialog.getByRole('button', { name: 'Exit preview' })).toBeEnabled()
  },
})

export const TopLeft = meta.story({ args: { position: 'top-left' } })
export const TopRight = meta.story({ args: { position: 'top-right' } })
export const BottomLeft = meta.story({ args: { position: 'bottom-left' } })
export const German = meta.story({ args: { locale: 'de' } })
