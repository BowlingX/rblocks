import type { ComponentRegistry, SchemaRegistry } from '@rblocks/core/cms'

import { HelloWorld } from './components/hello-world'
import { helloWorldSchema } from './schemas/hello-world.schema'

const schemas = { helloWorld: helloWorldSchema } satisfies SchemaRegistry

export const componentRegistry: ComponentRegistry<typeof schemas> = {
  helloWorld: { schema: helloWorldSchema, component: HelloWorld },
}
