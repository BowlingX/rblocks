import { defineConfig } from 'vite'

import { defineLibConfig } from '../../vite-config.blocks.js'

export default defineConfig(defineLibConfig({ dir: import.meta.dirname }))
