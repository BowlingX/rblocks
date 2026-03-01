import { globSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import preserveDirectives from 'rollup-preserve-directives'
import { defineConfig, type Plugin } from 'vite'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

const entries = Object.fromEntries(
	globSync('src/**/*.{ts,tsx}', {
		cwd: __dirname,
		exclude: ['**/*.d.ts', '**/*.stories.*', '**/*.story-fixtures.*', '**/*.spec.*', '**/*.test.*', '**/__tests__/**'],
	}).map((file) => [
		path.relative('src', file).replace(/\.tsx?$/, ''),
		path.resolve(__dirname, file),
	]),
)

const CSS_LAYER_ORDER =
	'@layer blocks-reset, blocks-tokens, blocks-components, blocks-modifiers;'

function prependCssLayerOrder(): Plugin {
	return {
		name: 'prepend-css-layer-order',
		enforce: 'post',
		generateBundle(_, bundle) {
			for (const asset of Object.values(bundle)) {
				if (asset.type === 'asset' && asset.fileName.endsWith('.css')) {
					const css =
						typeof asset.source === 'string'
							? asset.source
							: new TextDecoder().decode(asset.source)
					const lastImport = css.lastIndexOf('@import')
					if (lastImport >= 0) {
						const semi = css.indexOf(';', lastImport)
						asset.source = `${css.slice(0, semi + 1)}${CSS_LAYER_ORDER}${css.slice(semi + 1)}`
					} else {
						asset.source = `${CSS_LAYER_ORDER}${css}`
					}
				}
			}
		},
	}
}

function resolvePackageImports(): Plugin {
	return {
		name: 'resolve-package-imports',
		enforce: 'pre',
		resolveId(source) {
			if (!source.startsWith('#')) return null
			return path.resolve(__dirname, 'src', source.slice(1), 'index.ts')
		},
	}
}

export default defineConfig({
	plugins: [
		resolvePackageImports(),
		preserveDirectives() as Plugin,
		prependCssLayerOrder(),
	],
	build: {
		lib: { entry: entries, formats: ['es'] },
		cssCodeSplit: false,
		cssMinify: 'lightningcss',
		minify: false,
		rollupOptions: {
			external: (id) =>
				!id.startsWith('.') && !id.startsWith('/') && !id.startsWith('#'),
			output: {
				entryFileNames: '[name].js',
				chunkFileNames: '_shared/[name]-[hash].js',
				assetFileNames: 'style.css',
			},
			onwarn(warning, warn) {
				if (warning.code === 'MODULE_LEVEL_DIRECTIVE') return
				warn(warning)
			},
		},
		outDir: 'dist',
		emptyOutDir: true,
	},
})
