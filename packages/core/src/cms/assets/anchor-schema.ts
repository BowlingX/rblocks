import * as z from 'zod'

import { ANCHORS } from './anchor.js'

export const anchorSchema = z.enum(ANCHORS)
