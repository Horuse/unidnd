import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

import { glob, type Loader } from 'astro/loaders'
import { z } from 'astro/zod'
import { defineCollection } from 'astro:content'

const files = glob({ pattern: '**/*.mdx', base: './src/content/docs' })

const docs: Loader = {
	name: 'docs-with-changelog',
	async load(context) {
		await files.load(context)
		const { config, store, watcher } = context
		const path = fileURLToPath(new URL('../../CHANGELOG.md', config.root))
		const sync = async () => {
			const body = (await readFile(path, 'utf8')).replace(/^# .*\n+/, '')
			const data = await context.parseData({
				id: 'changelog',
				data: {
					title: 'Changelog',
					description: 'Notable changes to unidnd.',
					section: 'Project',
					order: 1,
					nav: false
				}
			})
			store.set({
				id: 'changelog',
				data,
				body,
				digest: context.generateDigest(body),
				rendered: await context.renderMarkdown(body)
			})
		}
		await sync()
		watcher?.add(path)
		watcher?.on('change', (changed) => {
			if (changed === path) void sync()
		})
	}
}

const schema = z.object({
	title: z.string(),
	description: z.string(),
	section: z.string(),
	order: z.number(),
	nav: z.boolean().default(true)
})

export const collections = { docs: defineCollection({ loader: docs, schema }) }
