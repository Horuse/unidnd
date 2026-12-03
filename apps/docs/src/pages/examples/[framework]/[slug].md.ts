import type { APIRoute, GetStaticPaths } from 'astro'

import { examplePages, type Page, toMarkdown } from '../../../lib/markdown'

export const getStaticPaths: GetStaticPaths = () =>
	examplePages().map((page) => {
		const [, , framework = '', slug = ''] = page.path.split('/')
		return { params: { framework, slug }, props: { page } }
	})

export const GET: APIRoute<{ page: Page }> = ({ props }) =>
	new Response(toMarkdown(props.page), {
		headers: { 'Content-Type': 'text/markdown; charset=utf-8' }
	})
