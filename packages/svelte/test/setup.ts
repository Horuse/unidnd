import { readFileSync } from 'node:fs'

import { GlobalRegistrator } from '@happy-dom/global-registrator'
import { plugin } from 'bun'
import { compile } from 'svelte/compiler'

GlobalRegistrator.register()

plugin({
	name: 'svelte',
	setup(builder) {
		builder.onLoad({ filter: /\.svelte$/ }, ({ path }) => {
			const result = compile(readFileSync(path, 'utf8'), {
				filename: path,
				generate: 'client',
				dev: false
			})
			return { contents: result.js.code, loader: 'js' }
		})
	}
})
