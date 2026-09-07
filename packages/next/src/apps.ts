import type { App } from './define.js'

const apps = new Map<string, App>()

export function registerApp(app: App) {
  apps.set(app.id, app)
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
