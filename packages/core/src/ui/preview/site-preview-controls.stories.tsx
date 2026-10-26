import { type FormEvent, useCallback, useState } from 'react'

import { http, HttpResponse } from 'msw/http'
import {
  expect,
  fireEvent,
  fn,
  userEvent,
  waitFor,
  within,
} from 'storybook/test'

import type {
  PreviewContext,
  PreviewDocumentInfo,
  PreviewPreferences,
} from '#preview'

import preview from '#.storybook/preview'
import { PreviewDocument, PreviewProvider } from '#preview/client/document.jsx'
import {
  dateTimeLocalInputToIso,
  isoToDateTimeLocalInput,
} from '#utils/format-datetime.js'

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
    variants: data['mode'] === 'variant' ? [String(data['variant'])] : [],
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
  const [session, setSession] = useState(props.session)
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
      setSession((current) => current && { ...current, context: next })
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
        <PreviewControls {...props} session={session} />
      </PreviewProvider>
    </div>
  )
}

const authUrl = 'https://preview-auth.example/api/auth'

const lasting = (
  context: PreviewContext,
  preferences?: PreviewPreferences,
) => ({
  context,
  preferences,
  expiresIn: 365 * 24 * 60 * 60,
})

const defaultArgs: PreviewControlsProps = {
  action: '/api/rblocks/preview',
  authUrl,
  session: lasting({ at: null, variants: [] }),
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

async function openPreviewControls(
  canvasElement: HTMLElement,
  title = 'Draft preview',
  trigger: string | RegExp = title,
) {
  const canvas = within(canvasElement)
  const body = within(canvasElement.ownerDocument.body)
  await userEvent.click(await canvas.findByRole('button', { name: trigger }))
  const dialog = within(await body.findByRole('dialog', { name: title }))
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
  args: { session: lasting({ at: null, variants: [document.variantId] }) },
  render: (args) => <Demo {...args} document={document} />,
  play: async ({ canvasElement }) => {
    submitted.mockClear()
    const { body, dialog } = await openPreviewControls(
      canvasElement,
      'Draft preview',
      /Draft preview · Early booking/u,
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
        mode: 'variant',
        documentId: document.documentId,
        variant: document.variants[1]!.id,
      }),
    )
  },
})

export const PinOnAnotherPage = meta.story({
  args: { session: lasting({ at: null, variants: [document.variantId] }) },
  play: async ({ canvasElement }) => {
    const { dialog } = await openPreviewControls(canvasElement)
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
  args: {
    session: lasting({ at: '2031-01-15T12:00:00.000Z', variants: [] }),
  },
  play: async ({ canvasElement }) => {
    const { canvas, body, dialog } = await openPreviewControls(canvasElement)
    expect(dialog.getByLabelText('Simulated date and time')).toHaveValue(
      isoToDateTimeLocalInput('2031-01-15T12:00:00.000Z'),
    )
    await fireEvent.change(dialog.getByLabelText('Simulated date and time'), {
      target: { value: '2032-02-16T13:00' },
    })
    await userEvent.click(canvas.getByRole('button', { name: 'Draft preview' }))
    // Reopen immediately, without waiting for the closing animation to unmount the form.
    await userEvent.click(canvas.getByRole('button', { name: 'Draft preview' }))
    const reopened = await body.findByRole('dialog', { name: 'Draft preview' })
    expect(
      within(reopened).getByLabelText('Simulated date and time'),
    ).toHaveValue(isoToDateTimeLocalInput('2031-01-15T12:00:00.000Z'))
  },
})

const posted = fn()

function previewRoute(expiresIn: number | null) {
  return http.post('*/api/rblocks/preview', async ({ request }) => {
    const data = Object.fromEntries(await request.formData())
    posted(data)
    return data['action'] === 'renew' || data['action'] === 'exit'
      ? HttpResponse.json({ next: '/', expiresIn })
      : new HttpResponse(null, { status: 401 })
  })
}

const mintedToken = (status: number) =>
  http.post(`${authUrl}/preview-token`, () =>
    status === 200
      ? HttpResponse.json({ token: 'fresh-token' })
      : new HttpResponse(null, { status }),
  )

async function expectEnded(canvasElement: HTMLElement) {
  const canvas = within(canvasElement)
  const notice = await canvas.findByRole('status')
  expect(notice).toHaveTextContent('Preview ended')
  expect(notice).toHaveTextContent('Open preview again from the editor.')
  expect(posted).toHaveBeenLastCalledWith(
    expect.objectContaining({ action: 'exit' }),
  )
  expect(canvas.queryByRole('button', { name: /Draft preview/u })).toBeNull()
  await userEvent.click(within(notice).getByRole('button', { name: 'Close' }))
  expect(canvas.queryByRole('status')).toBeNull()
}

/** An ended session renews through the editor login; when that fails, preview exits with a notice. */
export const Ended = meta.story({
  args: { session: null },
  render: (args) => <PreviewControls {...args} />,
  beforeEach({ msw }) {
    posted.mockClear()
    msw.use(previewRoute(null), mintedToken(401))
  },
  play: ({ canvasElement }) => expectEnded(canvasElement),
})

/** The session is renewed shortly before it expires, keeping the toolbar open. */
export const Renews = meta.story({
  args: { session: { context: { at: null, variants: [] }, expiresIn: 30 } },
  render: (args) => <PreviewControls {...args} />,
  beforeEach({ msw }) {
    posted.mockClear()
    msw.use(previewRoute(300), mintedToken(200))
  },
  play: async ({ canvasElement }) => {
    await waitFor(() =>
      expect(posted).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'renew',
          accessToken: 'fresh-token',
        }),
      ),
    )
    expect(posted).toHaveBeenCalledOnce()
    expect(
      within(canvasElement).getByRole('button', { name: /Draft preview/u }),
    ).toBeVisible()
  },
})

/** Apply meets an expired session and the editor login cannot renew it, so preview ends. */
export const RenewalFailed = meta.story({
  args: {
    session: lasting({ at: '2031-01-15T12:00:00.000Z', variants: [] }),
  },
  render: (args) => <PreviewControls {...args} />,
  beforeEach({ msw }) {
    posted.mockClear()
    msw.use(previewRoute(null), mintedToken(401))
  },
  play: async ({ canvasElement }) => {
    const { dialog } = await openPreviewControls(canvasElement)
    const input = dialog.getByLabelText('Simulated date and time')
    await fireEvent.change(input, { target: { value: '2032-02-16T13:00' } })
    await userEvent.click(dialog.getByRole('button', { name: 'Apply' }))
    await expectEnded(canvasElement)
  },
})

export const TopLeft = meta.story({ args: { position: 'top-left' } })
export const TopRight = meta.story({ args: { position: 'top-right' } })
export const BottomLeft = meta.story({ args: { position: 'bottom-left' } })
/** The controls follow the editor's saved language, theme and color scheme. */
export const EditorPreferences = meta.story({
  args: {
    session: lasting(
      { at: null, variants: [] },
      { locale: 'de', theme: 'dark', colorScheme: 'mauve' },
    ),
  },
  play: async ({ canvasElement }) => {
    const toolbar = await within(canvasElement).findByRole('complementary', {
      name: 'Entwurfsvorschau',
    })
    expect(toolbar.closest('[data-theme]')).toHaveAttribute(
      'data-color-scheme',
      'mauve',
    )
  },
})
