import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { parseEnv } from 'node:util'

const USAGE = `Usage: server:setup <user@server> [tailscale]

Prepares an Ubuntu server for this site and lets GitHub Actions deploy to it.
With "tailscale", the server joins your tailnet and closes SSH to the internet.
Run it again after changing .env.docker.`

const ROOT = path.resolve(import.meta.dirname, '../..')
const SERVER_FILES = [
  'deploy/server/setup.sh',
  'deploy/server/cloud-config.yaml',
  'deploy/server/receive.sh',
  '.env.docker',
]
const SSH_OPTIONS = ['-o', 'ConnectTimeout=15', '-o', 'ServerAliveInterval=15']
const SSH_THROUGH_TAILSCALE = 'allow in on tailscale0 to any port 22 proto tcp'
const CLOSE_SSH = [
  'delete allow 22/tcp',
  'delete limit 22/tcp',
  `delete ${SSH_THROUGH_TAILSCALE}`,
  'prepend deny 22/tcp',
  `prepend ${SSH_THROUGH_TAILSCALE}`,
]
  .map((rule) => `ufw ${rule}`)
  .join(' && ')
const STORAGE = [
  'S3_ENDPOINT',
  'S3_BUCKET',
  'S3_ACCESS_KEY_ID',
  'S3_SECRET_ACCESS_KEY',
]
const ENVIRONMENT = 'repos/{owner}/{repo}/environments/production'
const BRANCHES = `${ENVIRONMENT}/deployment-branch-policies`
const ONLY_CHOSEN_BRANCHES = JSON.stringify({
  deployment_branch_policy: {
    protected_branches: false,
    custom_branch_policies: true,
  },
})

interface Environment {
  protection_rules?: unknown[]
  deployment_branch_policy: { custom_branch_policies: boolean } | null
}

interface Server {
  address: string
  tailnet: string
  publicSsh: boolean
  hostKey: string
  privateKey: string
}

function readSettings() {
  const file = path.join(ROOT, '.env.docker')
  if (!existsSync(file)) {
    throw new Error(
      '.env.docker is missing. It is not in git; copy it from where the site was created.',
    )
  }
  const source = readFileSync(file, 'utf8')
  const { DOMAIN } = parseEnv(source)
  if (!DOMAIN) throw new Error('Set DOMAIN in .env.docker first')
  return parseEnv(source.replaceAll('${DOMAIN}', DOMAIN))
}

function github(args: string[], input?: string) {
  return execFileSync('gh', args, {
    cwd: ROOT,
    encoding: 'utf8',
    input,
    stdio: ['pipe', 'pipe', 'inherit'],
  })
}

function tryGithub(args: string[], input?: string) {
  const { status, stdout } = spawnSync('gh', args, {
    cwd: ROOT,
    encoding: 'utf8',
    input,
    stdio: ['pipe', 'pipe', 'ignore'],
  })
  return status === 0 ? stdout : undefined
}

function checkGitHub() {
  const permission = tryGithub([
    'repo',
    'view',
    '--json',
    'viewerPermission',
    '--jq',
    '.viewerPermission',
  ])
  if (permission === undefined) {
    throw new Error(
      'This needs the GitHub CLI (https://cli.github.com), signed in with "gh auth login", and the site pushed to a GitHub repository',
    )
  }
  if (permission.trim() !== 'ADMIN') {
    throw new Error(
      'This stores the deploy key in the GitHub repository, so you need to be an admin of it',
    )
  }
}

function readEnvironment() {
  const environment = tryGithub(['api', ENVIRONMENT])
  if (environment === undefined) return
  const { protection_rules: rules, deployment_branch_policy: policy } =
    JSON.parse(environment) as Environment
  return {
    isProtected: (rules ?? []).length > 0,
    choosesBranches: policy?.custom_branch_policies ?? false,
  }
}

function allowMain() {
  const list = JSON.parse(github(['api', BRANCHES])) as { total_count: number }
  if (list.total_count > 0) return
  github(['api', '--method', 'POST', BRANCHES, '--field', 'name=main'])
}

/** Lets only main read the deploy key, unless the environment is protected already; false when the GitHub plan cannot protect it. */
export function protectDeployKey() {
  if (!readEnvironment()?.isProtected) {
    tryGithub(
      ['api', '--method', 'PUT', ENVIRONMENT, '--input', '-'],
      ONLY_CHOSEN_BRANCHES,
    )
  }
  const environment = readEnvironment()
  if (!environment?.isProtected) return false
  if (environment.choosesBranches) allowMain()
  return true
}

function prepare(target: string, mode: string) {
  const archive = execFileSync('tar', ['--no-xattrs', '-cz', ...SERVER_FILES], {
    cwd: ROOT,
  })
  const remote = [
    'set -e; dir=$(mktemp -d); trap \'rm -rf "$dir"\' EXIT',
    'tar -xz -C "$dir"',
    `sudo -n bash "$dir/deploy/server/setup.sh" ${mode}`,
  ].join('; ')
  const { status, stdout } = spawnSync(
    'ssh',
    [...SSH_OPTIONS, target, remote],
    {
      encoding: 'utf8',
      input: archive,
      stdio: ['pipe', 'pipe', 'inherit'],
    },
  )
  if (status !== 0) {
    throw new Error(
      `\nSetting up ${target} did not finish; the reason is above. Running the command again is safe.`,
    )
  }
  return JSON.parse(stdout) as Server
}

function closePublicSsh(user: string, { tailnet }: Server) {
  const { status } = spawnSync(
    'ssh',
    [
      ...SSH_OPTIONS,
      '-o',
      'StrictHostKeyChecking=accept-new',
      `${user}@${tailnet}`,
      `sudo -n sh -c '${CLOSE_SSH}'`,
    ],
    { stdio: ['ignore', 'ignore', 'inherit'] },
  )
  return status === 0
}

function connectGitHub(server: Server, closed: boolean, isProtected: boolean) {
  const scope = isProtected ? ['--env', 'production'] : []
  const variables = {
    DEPLOY_HOST: closed ? server.tailnet : server.address,
    DEPLOY_HOST_KEY: server.hostKey,
    DEPLOY_NETWORK: closed ? 'tailscale' : 'public',
  }
  try {
    github(['secret', 'set', 'DEPLOY_SSH_KEY', ...scope], server.privateKey)
    for (const [name, value] of Object.entries(variables)) {
      github(['variable', 'set', name, '--body', value])
    }
  } catch {
    throw new Error(
      '\nThe server has a new deploy key, but GitHub does not know it yet, so deployments fail. Run the command again.',
    )
  }
}

function tailscaleHints({ tailnet }: Server, mode: string, closed: boolean) {
  if (mode === 'tailscale' && !closed) {
    return [
      `SSH is still open to the internet, because this computer cannot reach ${tailnet} through Tailscale. Install Tailscale here and run the command again.`,
    ]
  }
  if (!closed) return []
  return github(['variable', 'list', '--json', 'name']).includes(
    '"TS_CLIENT_ID"',
  )
    ? []
    : [
        'GitHub now has to connect through Tailscale too: set the variables TS_CLIENT_ID and TS_AUDIENCE as described under "Close SSH with Tailscale" in README.md.',
      ]
}

const keyHints = (isProtected: boolean) =>
  isProtected
    ? []
    : [
        'Everyone who can push to any branch of the GitHub repository can deploy to the server. To limit that to main, allow only the branch main in the "production" environment in the repository\'s settings, if your GitHub plan has environments, and run the command again.',
      ]

const storageHints = (settings: NodeJS.Dict<string>) =>
  STORAGE.every((name) => settings[name])
    ? []
    : [
        'Uploads and off-site backups need the S3_* settings in .env.docker. Fill them in and run the command again.',
      ]

function domainHints(settings: NodeJS.Dict<string>, address: string) {
  const { SITE_DOMAIN, CMS_DOMAIN, MEDIA_DOMAIN, DOMAIN } = settings
  const { INGRESS, CLOUDFLARE_TUNNEL_TOKEN } = settings
  if (CLOUDFLARE_TUNNEL_TOKEN && INGRESS !== 'public') return []
  const domains = new Set([SITE_DOMAIN, CMS_DOMAIN, MEDIA_DOMAIN, DOMAIN])
  const list = [...domains].map((domain) => `  ${domain}`).join('\n')
  return [`These domains need A records that point to ${address}:\n${list}`]
}

function main([target = '', mode = '']: string[]) {
  if (!target.includes('@') || !['', 'tailscale'].includes(mode)) {
    throw new Error(USAGE)
  }
  const settings = readSettings()
  checkGitHub()
  const isProtected = protectDeployKey()

  const server = prepare(target, mode)
  const [user = 'root'] = target.split('@')
  const closed =
    server.tailnet !== '' &&
    (!server.publicSsh ||
      (mode === 'tailscale' && closePublicSsh(user, server)))
  connectGitHub(server, closed, isProtected)

  const hints = [
    'The server is ready, and GitHub Actions can deploy to it.',
    ...tailscaleHints(server, mode, closed),
    ...keyHints(isProtected),
    ...storageHints(settings),
    ...domainHints(settings, server.address),
    'Then deploy with "gh workflow run deploy.yml", or push to main.',
  ]
  for (const hint of hints) console.log(`\n${hint}`)
}

if (import.meta.main) {
  try {
    main(process.argv.slice(2))
  } catch (error) {
    console.error(error instanceof Error ? error.message : error)
    process.exitCode = 1
  }
}
