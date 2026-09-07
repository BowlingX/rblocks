import { createRouteHandler } from '@rblocks/next/route'

import { app } from '@/rblocks'

export const { GET, POST, DELETE, OPTIONS } = createRouteHandler(app)
