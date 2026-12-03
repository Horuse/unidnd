import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { Resvg } from '@resvg/resvg-js'
import type { APIRoute, GetStaticPaths } from 'astro'
import satori from 'satori'

import { allPages } from '../../lib/markdown'

const fonts = join(process.cwd(), 'node_modules/@fontsource/inter/files')
const regular = readFileSync(join(fonts, 'inter-latin-500-normal.woff'))
const bold = readFileSync(join(fonts, 'inter-latin-700-normal.woff'))
const logo = `data:image/svg+xml;base64,${readFileSync(join(process.cwd(), 'public/logo.svg')).toString('base64')}`

const DEFAULT = {
	title: 'unidnd',
	description: 'A modular toolkit for building any drag and drop interface.',
	section: 'Drag and drop toolkit'
}

export const getStaticPaths: GetStaticPaths = async () => [
	{ params: { slug: 'default' }, props: { page: DEFAULT } },
	...(await allPages()).map((page) => ({
		params: { slug: page.path.slice(1) },
		props: { page }
	}))
]

const text = (children: string, style: Record<string, string | number>) => ({
	type: 'div',
	props: { style: { display: 'flex', ...style }, children }
})

export const GET: APIRoute<{ page: typeof DEFAULT }> = async ({ props }) => {
	const { title, description, section } = props.page
	const summary = description.length > 150 ? `${description.slice(0, 147)}...` : description
	const markup = {
		type: 'div',
		props: {
			style: {
				width: 1200,
				height: 630,
				display: 'flex',
				flexDirection: 'column',
				justifyContent: 'space-between',
				boxSizing: 'border-box',
				padding: 72,
				background: '#161616',
				color: '#fafafa',
				fontFamily: 'Inter'
			},
			children: [
				{
					type: 'div',
					props: {
						style: { display: 'flex', alignItems: 'center', gap: 20 },
						children: [
							{ type: 'img', props: { src: logo, width: 72, height: 72 } },
							text('unidnd', { fontSize: 40, fontWeight: 700 })
						]
					}
				},
				{
					type: 'div',
					props: {
						style: { display: 'flex', flexDirection: 'column', gap: 24 },
						children: [
							text(section, { fontSize: 30, fontWeight: 500, color: '#e78a53' }),
							text(title, { fontSize: 84, fontWeight: 700, lineHeight: 1.05 }),
							text(summary, {
								fontSize: 34,
								fontWeight: 500,
								color: '#a1a1aa',
								lineHeight: 1.3
							})
						]
					}
				}
			]
		}
	}
	const svg = await satori(markup, {
		width: 1200,
		height: 630,
		fonts: [
			{ name: 'Inter', data: regular, weight: 500, style: 'normal' },
			{ name: 'Inter', data: bold, weight: 700, style: 'normal' }
		]
	})
	const png = new Resvg(svg).render().asPng()
	return new Response(new Uint8Array(png), { headers: { 'Content-Type': 'image/png' } })
}
