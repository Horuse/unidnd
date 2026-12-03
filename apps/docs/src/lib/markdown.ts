import { getCollection } from 'astro:content'

import { examplesOf, svelteExampleFor, typescriptExampleFor } from './examples'
import { type Framework, SECTION_ORDER } from './nav'

const SITE = import.meta.env.SITE

export interface PageInfo {
	title: string
	description: string
	section: string
	path: string
}

const MANAGERS = [
	['npm', 'npm install'],
	['pnpm', 'pnpm add'],
	['bun', 'bun add'],
	['yarn', 'yarn add']
] as const

const LANGUAGES: Record<string, string> = {
	ts: 'ts',
	svelte: 'svelte',
	css: 'css',
	js: 'js',
	html: 'html'
}

function installBlock(pkg: string, dev: boolean) {
	const flag = dev ? ' -D' : ''
	const lines = MANAGERS.map(([, command]) => `${command}${flag} ${pkg}`)
	return `\`\`\`bash\n${lines.join('\n')}\n\`\`\``
}

function transformBody(body: string, path: string): string {
	const markdown = body
		.replace(/^import .+$\n?/gm, '')
		.replace(/<InstallTabs\s+pkg="([^"]+)"(\s+dev)?\s*\/>/g, (_, pkg: string, dev?: string) =>
			installBlock(pkg, Boolean(dev))
		)
		.replace(
			/<Callout(?:\s+type="[^"]*")?(?:\s+title="([^"]*)")?[^>]*>([\s\S]*?)<\/Callout>/g,
			(_, title: string | undefined, text: string) =>
				`> ${title ? `**${title}**: ` : ''}${text.trim().replaceAll('\n', '\n> ')}`
		)
		.replace(
			/<Demo\s+slug="([^"]+)"\s*\/>/g,
			(_, slug: string) =>
				`Live demo and source: [Svelte](/examples/svelte/${slug}) or [TypeScript](/examples/typescript/${slug}).`
		)
		.replace(
			/<PackageCards\s*\/>/g,
			[
				'- **Svelte**: build drag and drop interfaces with Svelte 5 components. Package: `@unidnd/svelte`. See [Quick start](/docs/svelte/quick-start).',
				'- **TypeScript**: build drag and drop interfaces on plain DOM, without a framework. Package: `@unidnd/dom`. See [Quick start](/docs/typescript/quick-start).'
			].join('\n')
		)
	const outside = markdown.replace(/```[\s\S]*?```/g, '').replace(/`[^`\n]*`/g, '')
	const leftover = /^import .+$|<[A-Z][A-Za-z]*[\s/>]/m.exec(outside)
	if (leftover) throw new Error(`${path}: markdown still has "${leftover[0]}"`)
	return markdown.replace(/\n{3,}/g, '\n\n').trim()
}

export function absolute(path: string) {
	return new URL(path, SITE).href
}

export type Page = PageInfo & { body: string }

export async function docPages(): Promise<Page[]> {
	const docs = await getCollection('docs')
	return docs
		.toSorted(
			(a, b) =>
				SECTION_ORDER.indexOf(a.data.section) - SECTION_ORDER.indexOf(b.data.section) ||
				a.data.order - b.data.order
		)
		.map((entry) => {
			const path = `/docs/${entry.id}`
			return {
				title: entry.data.title,
				description: entry.data.description,
				section: entry.data.section,
				path,
				body: transformBody(entry.body ?? '', path)
			}
		})
}

const FRAMEWORK_TITLES: Record<Framework, string> = { svelte: 'Svelte', typescript: 'TypeScript' }

export function examplePages(): Page[] {
	const entries = [
		...examplesOf('svelte').map((meta) => ({
			framework: 'svelte' as const,
			meta,
			example: svelteExampleFor(meta.slug)
		})),
		...examplesOf('typescript').map((meta) => ({
			framework: 'typescript' as const,
			meta,
			example: typescriptExampleFor(meta.slug)
		}))
	]
	return entries.flatMap(({ framework, meta, example }) => {
		if (!example) return []
		const sources = example.files.map((file) => {
			const extension = file.name.split('.').pop() ?? ''
			const language = LANGUAGES[extension] ?? ''
			return `## ${file.name}\n\n\`\`\`${language}\n${file.code.trimEnd()}\n\`\`\``
		})
		return [
			{
				title: meta.title,
				description: meta.description,
				section: `${FRAMEWORK_TITLES[framework]} examples`,
				path: `/examples/${framework}/${meta.slug}`,
				body: sources.join('\n\n')
			}
		]
	})
}

export function toMarkdown(page: Page) {
	return `# ${page.title}\n\n> ${page.description}\n\nSource: ${absolute(page.path)}\n\n${page.body}\n`
}

export async function allPages() {
	return [...(await docPages()), ...examplePages()]
}
