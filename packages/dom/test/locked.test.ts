import { afterEach, beforeAll, describe, expect, it } from 'bun:test'

import type { Strategy } from '@unidnd/core'

import { DomDnd, DomItem, grid, list } from '../src'

const rects = new WeakMap<Element, DOMRect>()

beforeAll(() => {
	Element.prototype.getBoundingClientRect = function (this: Element): DOMRect {
		return rects.get(this) ?? new DOMRect(0, 0, 0, 0)
	}
})

afterEach(() => {
	document.body.innerHTML = ''
})

function box(x: number, y: number, width: number, height: number): HTMLElement {
	const el = document.createElement('div')
	rects.set(el, new DOMRect(x, y, width, height))
	return el
}

function addList(dnd: DomDnd, id: string, left: number, count: number, strategy: Strategy) {
	const root = box(left, 0, 100, 400)
	document.body.append(root)
	const container = dnd.addContainer({ id, element: root, strategy })
	const items: DomItem[] = []
	for (let i = 0; i < count; i++) {
		const slot = box(left, i * 60, 100, 50)
		Object.defineProperty(slot, 'offsetHeight', { value: 50 })
		const content = box(left, i * 60, 100, 50)
		slot.append(content)
		root.append(slot)
		const item = new DomItem({ id: `${id}${i}`, element: slot, content, index: i })
		dnd.addItem(container, item)
		items.push(item)
	}
	return items
}

function startDrag(dnd: DomDnd, item: DomItem | undefined) {
	if (!item) throw new Error('no item')
	dnd.start(item, { x: 50, y: 25 }, { x: 0, y: 0, width: 100, height: 50 }, 'pointer')
	const operation = dnd.manager.operation.peek()
	if (!operation) throw new Error('no operation')
	return operation
}

for (const [name, locked, free] of [
	['list', list({ sortable: false }), list()],
	['grid', grid({ sortable: false }), grid()]
] as const) {
	describe(`a locked ${name}`, () => {
		it('gives its own item one zone that targets its own place', () => {
			const dnd = new DomDnd({ plugins: [] })
			const items = addList(dnd, 'a', 0, 4, locked)
			const operation = startDrag(dnd, items[1])
			const session = operation.sessions.get('a')
			expect(session?.zones()).toHaveLength(1)
			expect(session?.zones()[0]?.target).toEqual({ index: 1 })
			if (name === 'list') expect(session?.displacement({ index: 1 }).size).toBe(0)
		})

		it('does not move with the keyboard, and an item can leave', () => {
			const dnd = new DomDnd({ plugins: [] })
			const items = addList(dnd, 'a', 0, 4, locked)
			const session = startDrag(dnd, items[1]).sessions.get('a')
			for (const key of ['up', 'down', 'left', 'right', 'home', 'end'] as const) {
				expect(session?.navigate({ index: 1 }, key)).toBeNull()
			}
			expect(session?.leavesContainer?.('right')).toBe(true)
			expect(session?.leavesContainer?.('home')).toBe(false)
		})

		it('gives an item from another container one zone at the end', () => {
			const dnd = new DomDnd({ plugins: [] })
			const [first] = addList(dnd, 'a', 0, 2, free)
			addList(dnd, 'b', 200, 5, locked)
			const operation = startDrag(dnd, first)
			const session = operation.sessions.get('b')
			expect(session?.zones()).toHaveLength(1)
			expect(session?.zones()[0]?.target).toEqual({ index: 5 })
			expect(session?.navigate(null, 'down')).toEqual({ index: 5 })
		})

		it('keeps the order of a free container', () => {
			const dnd = new DomDnd({ plugins: [] })
			const items = addList(dnd, 'a', 0, 4, free)
			const session = startDrag(dnd, items[1]).sessions.get('a')
			expect(session?.zones().length).toBeGreaterThan(1)
		})
	})
}

describe('a locked list with a virtualizer', () => {
	it('puts a foreign item after the last item of the full list, not of the visible part', () => {
		const dnd = new DomDnd({ plugins: [] })
		const [first] = addList(dnd, 'a', 0, 2, list())
		addList(dnd, 'b', 200, 3, list({ sortable: false, count: () => 40 }))
		const session = startDrag(dnd, first).sessions.get('b')
		expect(session?.zones()[0]?.target).toEqual({ index: 40 })
	})
})
