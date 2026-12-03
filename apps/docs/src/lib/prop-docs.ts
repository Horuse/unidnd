import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import {
	createSourceFile,
	getLeadingCommentRanges,
	isIdentifier,
	isInterfaceDeclaration,
	isPropertySignature,
	type Node,
	ScriptTarget
} from 'typescript'

export interface PropDoc {
	signature: string
	doc: string
}

const lib = resolve(process.cwd(), '../../packages/svelte/src/lib')

const sources: Partial<Record<string, { file: string; interfaceName: string }>> = {
	Droppable: { file: 'types.ts', interfaceName: 'DroppableProps' },
	Draggable: { file: 'Draggable.svelte', interfaceName: 'Props' },
	DndProvider: { file: 'DndProvider.svelte', interfaceName: 'Props' }
}

function scriptOf(file: string, text: string): string {
	if (!file.endsWith('.svelte')) return text
	return /<script[^>]*>([\s\S]*?)<\/script>/.exec(text)?.[1] ?? ''
}

function docOf(text: string, node: Node): string {
	const ranges = getLeadingCommentRanges(text, node.getFullStart()) ?? []
	const range = ranges.findLast((r) => text.startsWith('/**', r.pos))
	if (!range) return ''
	return text
		.slice(range.pos + 3, range.end - 2)
		.split('\n')
		.map((line) => line.replace(/^\s*\*?\s?/, '').trim())
		.filter(Boolean)
		.join(' ')
}

function read(component: string): Map<string, PropDoc> {
	const result = new Map<string, PropDoc>()
	const source = sources[component]
	if (!source) return result
	const text = scriptOf(source.file, readFileSync(resolve(lib, source.file), 'utf8'))
	const file = createSourceFile(source.file, text, ScriptTarget.Latest, true)
	for (const statement of file.statements) {
		if (!isInterfaceDeclaration(statement) || statement.name.text !== source.interfaceName)
			continue
		for (const member of statement.members) {
			if (!isPropertySignature(member) || !isIdentifier(member.name)) continue
			const doc = docOf(text, member)
			if (!doc) continue
			const optional = member.questionToken ? '?' : ''
			result.set(member.name.text, {
				signature: `(property) ${member.name.text}${optional}: ${member.type?.getText(file) ?? 'unknown'}`,
				doc
			})
		}
	}
	return result
}

const cache = new Map<string, Map<string, PropDoc>>()

export function propDoc(component: string, prop: string): PropDoc | undefined {
	let docs = cache.get(component)
	if (!docs) {
		docs = read(component)
		cache.set(component, docs)
	}
	return docs.get(prop)
}

export const documentedComponents = Object.keys(sources)
