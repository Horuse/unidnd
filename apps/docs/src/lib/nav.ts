import { getCollection } from 'astro:content'

import { examplesOf } from './examples'

export type Framework = 'svelte' | 'typescript'

export const FRAMEWORKS: { id: Framework; title: string; start: string }[] = [
	{ id: 'svelte', title: 'Svelte', start: '/docs/svelte/quick-start' },
	{ id: 'typescript', title: 'TypeScript', start: '/docs/typescript/quick-start' }
]

export interface NavItem {
	title: string
	href: string
	framework?: Framework
}

export interface NavSection {
	title: string
	items: NavItem[]
}

export const SECTION_ORDER = [
	'Getting started',
	'Svelte',
	'TypeScript',
	'Concepts',
	'Guides',
	'Reference',
	'Project'
]

const FRAMEWORK_PATH = /^\/(?:docs|examples)\/(svelte|typescript)(?:\/|$)/

export function frameworkOf(path: string): Framework | undefined {
	const id = FRAMEWORK_PATH.exec(path)?.[1]
	return FRAMEWORKS.find((framework) => framework.id === id)?.id
}

export async function navigation(framework: Framework): Promise<NavSection[]> {
	const docs = await getCollection('docs')
	const sections = new Map<string, (NavItem & { order: number })[]>()
	for (const doc of docs) {
		if (!doc.data.nav) continue
		const href = `/docs/${doc.id}`
		const owner = frameworkOf(href)
		if (owner && owner !== framework) continue
		const list = sections.get(doc.data.section) ?? []
		list.push({ order: doc.data.order, title: doc.data.title, href, framework: owner })
		sections.set(doc.data.section, list)
	}
	const result: NavSection[] = [...sections.entries()]
		.toSorted(([a], [b]) => SECTION_ORDER.indexOf(a) - SECTION_ORDER.indexOf(b))
		.map(([title, items]) => ({
			title,
			items: items
				.toSorted((a, b) => a.order - b.order)
				.map((entry) => ({
					title: entry.title,
					href: entry.href,
					framework: entry.framework
				}))
		}))
	result.push({
		title: 'Examples',
		items: examplesOf(framework)
			.filter((example) => !example.embedded)
			.map((example) => ({
				title: example.title,
				href: `/examples/${framework}/${example.slug}`,
				framework
			}))
	})
	return result
}

export function flatten(sections: NavSection[]): NavItem[] {
	return sections.flatMap((section) => section.items)
}

/** The pages that the previous and next links of `path` move through. */
export async function pagerItems(path: string): Promise<NavItem[]> {
	const framework = frameworkOf(path)
	if (framework) return flatten(await navigation(framework))
	return flatten(await navigation('svelte')).filter((item) => !item.framework)
}
