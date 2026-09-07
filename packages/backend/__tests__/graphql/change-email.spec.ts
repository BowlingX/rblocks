import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { releaseWorkerUtils } from '#worker/utils.js'

import {
  authedPost,
  createTestUser,
  getTestApp,
  loginTestUser,
  setup,
} from '../helpers/utils.js'

setup()

interface SendEmailJobRow {
  payload: {
    template: string
    to: string
    userId: string
    props: { url: string; newEmail?: string }
  }
}

async function findSendEmailJobs(template: string) {
  const { rows } = await getDbPool().query<SendEmailJobRow>(
    `select jobs.payload from graphile_worker._private_jobs as jobs
     join graphile_worker._private_tasks as tasks on tasks.id = jobs.task_id
     where tasks.identifier = 'sendEmail'
       and jobs.payload->>'template' = $1
     order by jobs.run_at`,
    [template],
  )
  return rows
}

describe('change email flow', () => {
  const oldEmail = 'change-email-old@example.com'
  const newEmail = 'change-email-new@example.com'
  let headers: Headers

  beforeAll(async () => {
    const user = await createTestUser(oldEmail, 'test-password-123', 'Ada')
    await getDbPool().query(
      `update app_auth."user" set "emailVerified" = true where id = $1`,
      [user.id],
    )
    headers = (await loginTestUser(user.id)).headers
  })

  afterAll(async () => {
    await releaseWorkerUtils()
  })

  it('enqueues a confirmation email to the current address', async () => {
    const res = await authedPost(headers, '/api/auth/change-email', {
      newEmail,
      callbackURL: 'http://localhost:3000/rblocks/editor',
    })
    expect(res.status).toBe(200)

    const jobs = await findSendEmailJobs('changeEmailConfirmation')
    expect(jobs).toHaveLength(1)
    const { payload } = jobs[0]!
    expect(payload.to).toBe(oldEmail)
    expect(payload.userId).toBeTruthy()
    expect(payload.props.newEmail).toBe(newEmail)
    const callbackURL = new URL(payload.props.url).searchParams.get(
      'callbackURL',
    )
    expect(callbackURL).toContain('auth-action=email-change-confirmed')
  })

  it('keeps the old email and enqueues verification for the new one after approval', async () => {
    const [job] = await findSendEmailJobs('changeEmailConfirmation')
    const url = new URL(job!.payload.props.url)

    const res = await getTestApp().request(url.pathname + url.search, {
      headers: Object.fromEntries(headers.entries()),
    })
    expect(res.status).toBeLessThan(400)

    const verifyJobs = await findSendEmailJobs('verifyEmail')
    expect(verifyJobs).toHaveLength(1)
    expect(verifyJobs[0]!.payload.to).toBe(newEmail)
    const verifyCallbackURL = new URL(
      verifyJobs[0]!.payload.props.url,
    ).searchParams.get('callbackURL')
    expect(verifyCallbackURL).toContain('auth-action=email-change-completed')

    const { rows } = await getDbPool().query<{ email: string }>(
      `select email from app_auth."user" where email in ($1, $2)`,
      [oldEmail, newEmail],
    )
    expect(rows[0]?.email).toBe(oldEmail)
  })
})
