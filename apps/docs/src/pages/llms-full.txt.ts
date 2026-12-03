import type { APIRoute } from 'astro'

import { allPages, toMarkdown } from '../lib/markdown'

export const GET: APIRoute = async () => {
	const pages = await allPages()
	return new Response(pages.map(toMarkdown).join('\n---\n\n'), {
		headers: { 'Content-Type': 'text/plain; charset=utf-8' }
	})
}
