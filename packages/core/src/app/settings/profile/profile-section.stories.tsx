import { HttpResponse, http } from 'msw/http'
import { expect, fn, userEvent, waitFor } from 'storybook/test'

import preview from '#.storybook/preview'
import { adminStoryDecorators } from '#app/admin/__fixtures__/admin-story-providers.jsx'
import {
  ADMIN_SESSION,
  type StorySession,
  avatarUploadConfigHandler,
  requestHold,
  sessionHandler,
  updateUserHandler,
  withinButtons,
} from '#app/auth/__fixtures__/auth-story-mocks.jsx'
import {
  mockCreateAvatarUploadMutationBlocks,
  mockFinalizeAvatarUploadMutationBlocks,
  mockRemoveAvatarMutationBlocks,
} from '#cms/static/__mocks__/msw.js'

import { ProfileSection } from './profile-section.js'

const STORY_PICTURE = '/api/assets/avatar/proxy/picture.webp'

const uploadedBytes = fn()
const finalizedUploads = fn()
const removals = fn()
const renames = fn()

const upload = requestHold()

/** A signed-in session whose picture the mocked upload and remove flows swap. */
function storySession(image: string | null) {
  const session: StorySession = {
    ...ADMIN_SESSION,
    user: { ...ADMIN_SESSION.user, image },
  }
  return [
    sessionHandler(session),
    avatarUploadConfigHandler(),
    mockCreateAvatarUploadMutationBlocks(() =>
      HttpResponse.json({
        data: {
          createAvatarUpload: {
            __typename: 'CreateAvatarUploadPayload',
            userAssetId: 'avatar-1',
            method: 'PUT',
            url: `${window.location.origin}/story-uploads/avatar-1.png`,
            headers: { 'Content-Type': 'image/png' },
          },
        },
      }),
    ),
    http.put('*/story-uploads/:key', async ({ request }) => {
      uploadedBytes((await request.arrayBuffer()).byteLength)
      await upload.wait()
      return new HttpResponse(null, { status: 200 })
    }),
    mockFinalizeAvatarUploadMutationBlocks(({ variables }) => {
      finalizedUploads(variables.userAssetId)
      session.user.image = STORY_PICTURE
      return HttpResponse.json({
        data: {
          finalizeAvatarUpload: {
            __typename: 'FinalizeAvatarUploadPayload',
            image: STORY_PICTURE,
          },
        },
      })
    }),
    mockRemoveAvatarMutationBlocks(() => {
      removals()
      session.user.image = null
      return HttpResponse.json({
        data: {
          removeAvatar: { __typename: 'RemoveAvatarPayload', result: true },
        },
      })
    }),
    updateUserHandler(async ({ request }) => {
      renames(await request.json())
      return HttpResponse.json({ status: true })
    }),
  ]
}

const meta = preview.meta({
  title: 'App/Settings/Profile',
  component: ProfileSection,
  decorators: [
    (Story) => (
      <div style={{ width: '28rem' }}>
        <Story />
      </div>
    ),
    ...adminStoryDecorators,
  ],
  beforeEach: [
    ({ msw }) => {
      msw.use(...storySession(null))
    },
    () => {
      uploadedBytes.mockClear()
      finalizedUploads.mockClear()
      removals.mockClear()
      renames.mockClear()
    },
  ],
})

/** Without a picture the initial stands in and an upload is offered. */
export const Default = meta.story({
  play: async ({ canvasElement }) => {
    const canvas = withinButtons(canvasElement)
    expect(await canvas.findButton('Upload picture')).toBeVisible()
    expect(canvas.getByText('A')).toBeVisible()
    expect(canvas.queryButton('Remove')).not.toBeInTheDocument()
  },
})

/** A chosen file is uploaded to the presigned URL and becomes the picture. */
export const Upload = meta.story({
  beforeEach: upload.hold,
  play: async ({ canvasElement }) => {
    const canvas = withinButtons(canvasElement)
    await canvas.findButton('Upload picture')
    const file = new File([new Uint8Array(64)], 'me.png', { type: 'image/png' })
    await userEvent.upload(canvas.getByLabelText('Profile picture'), file)

    expect(await canvas.findButton('Uploading…')).toBeDisabled()
    upload.release()
    await waitFor(() => {
      expect(uploadedBytes).toHaveBeenCalledWith(64)
      expect(finalizedUploads).toHaveBeenCalledWith('avatar-1')
    })
    expect(await canvas.findButton('Change picture')).toBeVisible()
  },
})

/** Removing the picture brings the initial back. */
export const Remove = meta.story({
  beforeEach: ({ msw }) => {
    msw.use(...storySession(STORY_PICTURE))
  },
  play: async ({ canvasElement }) => {
    const canvas = withinButtons(canvasElement)
    await userEvent.click(await canvas.findButton('Remove'))

    await waitFor(() => expect(removals).toHaveBeenCalledOnce())
    expect(await canvas.findButton('Upload picture')).toBeVisible()
  },
})

/** Saving is enabled once the display name changes. */
export const Rename = meta.story({
  play: async ({ canvasElement }) => {
    const canvas = withinButtons(canvasElement)
    const field = await canvas.findByLabelText('Display name')
    const save = canvas.getButton('Save')
    expect(field).toHaveValue('Ada Admin')
    expect(save).toBeDisabled()

    await userEvent.clear(field)
    await userEvent.type(field, 'Ada Lovelace')
    await userEvent.click(save)

    await waitFor(() =>
      expect(renames).toHaveBeenCalledWith({ name: 'Ada Lovelace' }),
    )
  },
})
