import type { App } from './define.js'

/** The id `defineApp` gives an app without one. */
export const DEFAULT_APP_ID = 'default'

const apps = new Map<string, App>()

export function registerApp(app: App) {
  apps.set(app.id, app)
}

export function registeredApps() {
  return [...apps.values()]
}

export function appById(id: string) {
  const app = apps.get(id)
  if (!app) {
    throw new Error(
      `@rblocks/next: no app "${id}" is defined; import the module that calls defineApp() before rendering.`,
    )
  }
  return app
}
