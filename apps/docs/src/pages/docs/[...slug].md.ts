import type { APIRoute, GetStaticPaths } from 'astro'

import { docPages, type Page, toMarkdown } from '../../lib/markdown'

export const getStaticPaths: GetStaticPaths = async () =>
	(await docPages()).map((page) => ({
		params: { slug: page.path.replace('/docs/', '') },
		props: { page }
	}))

export const GET: APIRoute<{ page: Page }> = ({ props }) =>
	new Response(toMarkdown(props.page), {
		headers: { 'Content-Type': 'text/markdown; charset=utf-8' }
	})
