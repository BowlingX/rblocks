import { lazy, useId, useState } from 'react'

import { LayoutDashboard, Settings2 } from 'lucide-react'
import { MemoryRouter } from 'react-router'
import { expect, userEvent, waitFor, within } from 'storybook/test'

import preview from '#.storybook/preview'
import { FormActions } from '#app/ui/form-actions'
import { UsageGrid } from '#cms/references'
import { SAMPLE_USAGES } from '#cms/references/references.story-fixtures.jsx'
import { ConflictFormShell } from '#editor/restore/conflict-form-shell.jsx'
import { defineComponent, field } from '#schema'
import { Alert } from '#ui/alert'
import { Button } from '#ui/button'
import { CopyField } from '#ui/copy-button'
import { Dialog } from '#ui/dialog'
import { FormDialog } from '#ui/form/form-dialog'
import { FormPane } from '#ui/form/form-pane'
import { expectFooterPinned } from '#ui/form/form-pane/form-pane.story-fixtures.js'
import { JsonForm, fieldErrorsSchema } from '#ui/form/json-form'
import { componentSchemaToFormSchemaProps } from '#ui/form/json-form/json-schema'
import { Tabs } from '#ui/layout/tabs'
import { Text } from '#ui/text'

const iframe = (height: number) => ({
  docs: { story: { inline: false, iframeHeight: `${height}px` } },
})

/** One open example per dialog pattern. */
const meta = preview.meta({
  title: 'Guidelines/Dialogs',
  tags: ['!autodocs'],
  parameters: { layout: 'fullscreen', ...iframe(360) },
})

/** Confirms one action. */
export const Confirm = meta.story({
  render: function Render() {
    const [open, setOpen] = useState(true)
    return (
      <Dialog.Confirm
        open={open}
        onOpenChange={setOpen}
        title='Delete "Summer campaign"?'
        description="The folder and its 12 assets are removed for everyone."
        confirmLabel="Delete"
        variant="destructive"
        onConfirm={() => setOpen(false)}
      />
    )
  },
})

/** Confirms a delete that affects other content: warns and lists it, without blocking. */
export const ConfirmWithImpact = meta.story({
  parameters: iframe(560),
  render: function Render() {
    const [open, setOpen] = useState(true)
    return (
      <MemoryRouter>
        <Dialog.Confirm
          open={open}
          onOpenChange={setOpen}
          size="wide"
          title='Delete "hero.jpg"?'
          confirmLabel="Delete"
          variant="destructive"
          onConfirm={() => setOpen(false)}
          banner={
            <Dialog.Banner variant="warning" title="Used in 3 places">
              Every placement of this asset stays empty until someone picks a
              replacement.
            </Dialog.Banner>
          }
        >
          <UsageGrid usages={SAMPLE_USAGES} />
        </Dialog.Confirm>
      </MemoryRouter>
    )
  },
})

const inviteForm = componentSchemaToFormSchemaProps(
  defineComponent({
    type: 'guidelineInvite',
    props: field.object({
      email: field.string({ label: 'Email' }),
      name: field.string({ label: 'Name' }).optional(),
    }),
  }),
)

const serverErrors = fieldErrorsSchema([
  {
    path: '',
    message: 'Invitations are paused while the mail server is down.',
  },
  { path: 'email', message: 'A user with this email already exists.' },
])

/** Form dialog after a rejected submit. */
export const Form = meta.story({
  parameters: iframe(520),
  render: function Render() {
    const [open, setOpen] = useState(true)
    const [errors, setErrors] = useState<typeof serverErrors>()
    const close = () => setOpen(false)
    return (
      <FormDialog open={open} onClose={close} label="Invite user">
        <JsonForm
          title="Invite user"
          aria-label="Invite user"
          schema={inviteForm.jsonSchema}
          uiSchema={inviteForm.uiSchema}
          validator={inviteForm.validator}
          formData={{ email: 'ada@example.com', name: 'Ada' }}
          extraErrors={errors}
          onSubmit={() => setErrors(serverErrors)}
        >
          <FormActions
            panel
            label="Send invite"
            submittingLabel="Sending…"
            onCancel={close}
          />
        </JsonForm>
      </FormDialog>
    )
  },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await userEvent.click(
      await body.findByRole('button', { name: 'Send invite' }),
    )
    await body.findByText(/^Invitations are paused/u)
    await userEvent.click(body.getByRole('textbox', { name: 'Email' }))
    await waitFor(() =>
      expect(
        body.getByText('A user with this email already exists.'),
      ).toBeVisible(),
    )
  },
})

const slugForm = componentSchemaToFormSchemaProps(
  defineComponent({
    type: 'guidelineSlugConflict',
    props: field.object({ slug: field.string({ label: 'Slug' }) }),
  }),
)

/** Form dialog with context above the form. */
export const FormWithContext = meta.story({
  parameters: iframe(420),
  render: function Render() {
    const [open, setOpen] = useState(true)
    const cancel = () => setOpen(false)
    return (
      <FormDialog open={open} label="Resolve slug conflict" onClose={cancel}>
        <ConflictFormShell
          title="Choose a new slug"
          message='Another page already uses "/pricing". Pick a different slug to restore this page.'
          schemaProps={slugForm}
          formData={{ slug: 'pricing' }}
          submitting={false}
          onChange={() => {}}
          onSubmit={cancel}
          onCancel={cancel}
        />
      </FormDialog>
    )
  },
})

/** Shows a value only once. */
export const RevealOnce = meta.story({
  render: () => (
    <Dialog.Root defaultOpen>
      <Dialog.Window size="md">
        <Dialog.Header title="Client secret for Nightly export" />
        <Dialog.Banner variant="warning">
          Copy the secret now. It is shown only once and cannot be recovered
          later.
        </Dialog.Banner>
        <Dialog.Body gap="md">
          <CopyField label="Client secret" value="sk_3f9a2c7e51b84d06" />
        </Dialog.Body>
        <Dialog.Footer>
          <Dialog.Close
            render={
              <Button variant="primary" size="sm">
                Done
              </Button>
            }
          />
        </Dialog.Footer>
      </Dialog.Window>
    </Dialog.Root>
  ),
})

/** Blocks until the user acts. */
export const Blocking = meta.story({
  render: () => (
    <Dialog.Root open disablePointerDismissal>
      <Dialog.Window size="sm">
        <Dialog.Header title="Session expired" />
        <Dialog.Banner variant="warning">
          Your changes are saved. Reload to sign in again.
        </Dialog.Banner>
        <Dialog.Body>
          <Text variant="secondary" size="sm">
            Other open tabs need a reload as well.
          </Text>
        </Dialog.Body>
        <Dialog.Footer>
          <Button variant="primary" size="sm">
            Reload application
          </Button>
        </Dialog.Footer>
      </Dialog.Window>
    </Dialog.Root>
  ),
})

/** Wizard step that failed. */
export const StepFailure = meta.story({
  render: () => (
    <Dialog.Root defaultOpen>
      <Dialog.Window size="sm">
        <Dialog.Header title="Add a passkey" />
        <Dialog.StepFailure onRetry={() => {}} onCancel={() => {}}>
          The browser cancelled the request. Try again or use another device.
        </Dialog.StepFailure>
      </Dialog.Window>
    </Dialog.Root>
  ),
})

const versions = ['12 May, 14:02', '11 May, 09:40', '2 May, 17:15']

/** Read-only list. */
export const Browse = meta.story({
  render: () => (
    <Dialog.Root defaultOpen>
      <Dialog.Window size="md">
        <Dialog.Header title="Version history" />
        <Dialog.Body gap="sm">
          {versions.map((version) => (
            <Text key={version} size="sm">
              Published {version}
            </Text>
          ))}
        </Dialog.Body>
        <Dialog.Footer>
          <Dialog.Close
            render={
              <Button variant="ghost" size="sm">
                Close
              </Button>
            }
          />
        </Dialog.Footer>
      </Dialog.Window>
    </Dialog.Root>
  ),
})

/** Wizard step that explains itself and reports a retryable failure above the dialog. */
export const StepWithContext = meta.story({
  parameters: iframe(420),
  render: () => (
    <Dialog.Root defaultOpen>
      <Dialog.Window size="sm">
        <Dialog.Above>
          <Alert variant="info">
            You have been signed in for a while. Please confirm it’s you.
          </Alert>
          <Alert variant="destructive">
            Sign-in with your identity provider failed. Please try again.
          </Alert>
        </Dialog.Above>
        <Dialog.Header title="Confirm with Google" />
        <Dialog.Body>
          <Text variant="secondary" size="sm">
            A window opens so you can sign in with Google again.
          </Text>
        </Dialog.Body>
        <Dialog.Footer>
          <Dialog.Close
            render={
              <Button variant="ghost" size="sm">
                Cancel
              </Button>
            }
          />
          <Button variant="primary" size="sm">
            Continue with Google
          </Button>
        </Dialog.Footer>
      </Dialog.Window>
    </Dialog.Root>
  ),
})

/** Wizard step waiting for something without a known shape. */
export const StepLoading = meta.story({
  render: () => (
    <Dialog.Root defaultOpen>
      <Dialog.Window size="sm">
        <Dialog.Header title="Add a passkey" />
        <Dialog.Body>
          <Dialog.Loading>Follow your browser’s prompt.</Dialog.Loading>
        </Dialog.Body>
      </Dialog.Window>
    </Dialog.Root>
  ),
})

const StillLoading = lazy(() => new Promise<never>(() => {}))

/** Feature window while its lazy content loads. */
export const LargeWindowLoading = meta.story({
  parameters: iframe(720),
  render: function Render() {
    const [open, setOpen] = useState(true)
    return (
      <Dialog.LazyWindow
        open={open}
        onOpenChange={setOpen}
        title="Settings"
        fill
      >
        <StillLoading />
      </Dialog.LazyWindow>
    )
  },
})

/** Hosts a whole feature. */
export const LargeWindow = meta.story({
  parameters: iframe(420),
  render: function Render() {
    const [open, setOpen] = useState(true)
    return (
      <Dialog.LazyWindow open={open} onOpenChange={setOpen} title="Settings">
        <Text size="sm">
          Feature windows load their content lazily and close from the header.
        </Text>
      </Dialog.LazyWindow>
    )
  },
})

const notificationsForm = componentSchemaToFormSchemaProps(
  defineComponent({
    type: 'guidelineNotifications',
    props: field.object({
      replyTo: field.string({ label: 'Reply-to email' }),
      digest: field.boolean({ label: 'Weekly digest' }),
    }),
  }),
)

/** Settings form in one tab of a large window, its actions pinned to the bottom edge. */
export const FormInTabs = meta.story({
  parameters: iframe(720),
  render: function Render() {
    const [open, setOpen] = useState(true)
    const formId = useId()
    const close = () => setOpen(false)
    return (
      <Dialog.LazyWindow
        open={open}
        onOpenChange={setOpen}
        title="Project"
        fill
      >
        <Tabs.Root orientation="vertical" defaultValue="settings">
          <Tabs.Item
            value="overview"
            label="Overview"
            icon={<LayoutDashboard />}
            padded
          >
            <Text size="sm">Read-only tabs keep their own padding.</Text>
          </Tabs.Item>
          <Tabs.Item value="settings" label="Settings" icon={<Settings2 />}>
            <FormPane.Root>
              <FormPane.Body>
                <JsonForm
                  id={formId}
                  title="Notifications"
                  aria-label="Notifications"
                  schema={notificationsForm.jsonSchema}
                  uiSchema={notificationsForm.uiSchema}
                  validator={notificationsForm.validator}
                  formData={{ replyTo: 'team@example.com', digest: true }}
                  onSubmit={close}
                />
              </FormPane.Body>
              <FormActions panel form={formId} label="Save" onCancel={close} />
            </FormPane.Root>
          </Tabs.Item>
        </Tabs.Root>
      </Dialog.LazyWindow>
    )
  },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    const save = await body.findByRole('button', { name: 'Save' })
    await expectFooterPinned(save)
    await expect(
      save.getBoundingClientRect().top -
        body
          .getByRole('switch', { name: 'Weekly digest' })
          .getBoundingClientRect().bottom,
    ).toBeGreaterThan(100)
  },
})
