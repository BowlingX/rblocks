import { spawn } from 'node:child_process'
import { createInterface } from 'node:readline'
import { chromium } from 'playwright'

const CONSENT_URL = /^OAUTH_CONSENT_URL: (\S+)$/u

const [command = '', ...args] = process.argv.slice(2)
const email = process.env['MCP_LOGIN_EMAIL'] ?? ''
const password = process.env['MCP_LOGIN_PASSWORD'] ?? ''

const browser = await chromium.launch()
const child = spawn(command, args, { stdio: ['ignore', 'inherit', 'pipe'] })
const exitCode = new Promise<number>((resolve) => {
  child.on('exit', (code) => resolve(code ?? 1))
})
const consents: Promise<void>[] = []

async function consent(url: string) {
  const context = await browser.newContext({ ignoreHTTPSErrors: true })
  const page = await context.newPage()
  await page.goto(url)
  const emailField = page.getByLabel('E-Mail-Address')
  const authorize = page.getByRole('button', { name: 'Authorize', exact: true })
  await emailField.or(authorize).first().waitFor()
  if (await emailField.isVisible()) {
    await emailField.fill(email)
    await page.getByLabel('Password', { exact: true }).fill(password)
    await page.getByRole('button', { name: 'Login', exact: true }).click()
  }
  await authorize.click()
  await page.waitForURL(
    (target) => target.protocol === 'http:' && target.hostname === 'localhost',
  )
  await context.close()
}

createInterface({ input: child.stderr }).on('line', (line) => {
  process.stderr.write(`${line}\n`)
  const url = CONSENT_URL.exec(line)?.[1]
  if (!url) return
  consents.push(
    consent(url).catch((error: unknown) => {
      process.stderr.write(`consent failed: ${String(error)}\n`)
      child.kill()
    }),
  )
})

const code = await exitCode
await Promise.all(consents)
await browser.close()
process.exitCode = code
