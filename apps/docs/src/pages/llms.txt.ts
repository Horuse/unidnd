import type { APIRoute } from 'astro'

import { absolute, allPages } from '../lib/markdown'

export const GET: APIRoute = async () => {
	const pages = await allPages()
	const sections = Map.groupBy(pages, (page) => page.section)
	const lines = [
		'# unidnd',
		'',
		'> A modular toolkit for drag and drop. A framework-agnostic core, a DOM package and a Svelte 5 adapter.',
		'',
		`Each page below is also available as Markdown. The full text of all pages is in [llms-full.txt](${absolute('/llms-full.txt')}).`
	]
	for (const [section, items] of sections) {
		lines.push('', `## ${section}`, '')
		for (const page of items) {
			lines.push(`- [${page.title}](${absolute(`${page.path}.md`)}): ${page.description}`)
		}
	}
	return new Response(`${lines.join('\n')}\n`, {
		headers: { 'Content-Type': 'text/plain; charset=utf-8' }
	})
}
