export const STEP_TITLES = {
  prepare: 'Downloading the backend',
  files: 'Creating the project files',
  install: 'Installing the packages',
  git: 'Creating the git repository',
  images: 'Downloading the Docker images',
  database: 'Setting up the database',
  account: 'Creating your account',
  clients: 'Connecting the site and the app',
  backend: 'Starting the backend',
} as const

export type StepId = keyof typeof STEP_TITLES

export type OnStep = (id: StepId, state: 'running' | 'done') => void

export const STEP_IDS = Object.keys(STEP_TITLES) as [StepId, ...StepId[]]

interface Skips {
  skipInstall: boolean
  skipGit: boolean
  skipDocker: boolean
}

/** The steps a run takes, in order. */
export function plannedSteps({ skipInstall, skipGit, skipDocker }: Skips) {
  const local: Partial<Record<StepId, boolean>> = {
    files: true,
    install: !skipInstall,
    git: !skipGit,
  }
  return STEP_IDS.filter((id) => local[id] ?? !skipDocker)
}
