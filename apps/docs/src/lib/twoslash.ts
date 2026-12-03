import { resolve } from 'node:path'

import { create_highlighter } from '@twinkleplop/twoslash-svelte'

import { documentedComponents, propDoc } from './prop-docs'

const packages = resolve(process.cwd(), '../../packages')

const highlighter = create_highlighter({
	twoslash: {
		compilerOptions: {
			paths: {
				'@unidnd/core': [`${packages}/core/dist/index.d.ts`],
				'@unidnd/dom': [`${packages}/dom/dist/index.d.ts`],
				'@unidnd/svelte': [`${packages}/svelte/dist/index.d.ts`]
			}
		}
	},
	on_error: () => undefined
})

function errorCodes(error: unknown): string[] {
	const text = error instanceof Error ? error.message : String(error)
	const match = /not marked as being expected: ([\d ]+)\./.exec(text)
	return match?.[1]?.trim().split(' ') ?? []
}

/** Returns Svelte source as HTML with type hovers, or null when twoslash cannot process it. */
export function highlightSvelte(code: string): string | null {
	try {
		return highlighter(code)
	} catch (error) {
		const codes = errorCodes(error)
		if (codes.length === 0) return null
		try {
			return highlighter(`// @errors: ${codes.join(' ')}\n${code}`)
		} catch {
			return null
		}
	}
}

const escapeHtml = (text: string) =>
	text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')

/**
 * Adds hovers to attribute names of the library components, with text from the JSDoc of their
 * props.
 */
export function hoverProps(html: string): string {
	let component: string | null = null
	let previous = ''
	return html.replaceAll(
		/<span class="(tag_name|attr_name|punctuation)">([^<]*)<\/span>/g,
		(match, kind: string, text: string) => {
			const before = previous
			previous = kind === 'punctuation' ? text : kind
			if (kind === 'tag_name') {
				component = before === '&lt;' && documentedComponents.includes(text) ? text : null
				return match
			}
			if (kind === 'punctuation') {
				if (text === '&gt;' || text === '/&gt;') component = null
				return match
			}
			const info = component ? propDoc(component, text) : undefined
			if (!info) return match
			return `<span class="twoslash-hover"><span class="twoslash-target">${match}</span><span class="twoslash-popover" aria-hidden="true"><span class="twoslash-popover-type">${escapeHtml(info.signature)}</span><span class="twoslash-popover-docs">${escapeHtml(info.doc)}</span></span></span>`
		}
	)
}
