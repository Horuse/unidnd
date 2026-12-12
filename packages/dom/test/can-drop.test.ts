import { afterEach, beforeAll, describe, expect, it } from 'bun:test'

import type { Strategy } from '@unidnd/core'

import { asDomContainer, DomDnd, DomItem, list } from '../src'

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
	dnd.start({
		item,
		pointer: { x: 50, y: 25 },
		rect: { x: 0, y: 0, width: 100, height: 50 },
		mode: 'pointer'
	})
	const operation = dnd.manager.operation.peek()
	if (!operation) throw new Error('no operation')
	return operation
}

describe('canDrop with the keyboard', () => {
	it('skips a container that rejects every place', () => {
		const dnd = new DomDnd({ plugins: [] })
		const [first] = addList(dnd, 'a', 0, 2, list())
		addList(dnd, 'b', 200, 2, list())
		addList(dnd, 'c', 400, 2, list())
		const b = dnd.manager.getContainer('b')
		if (!b) throw new Error('no container')
		asDomContainer(b).options.canDrop = () => false
		const operation = startDrag(dnd, first)
		dnd.navigate('right')
		expect(operation.over.peek()?.containerId).toBe('c')
	})

	it('moves to a container that allows a place', () => {
		const dnd = new DomDnd({ plugins: [] })
		const [first] = addList(dnd, 'a', 0, 2, list())
		addList(dnd, 'b', 200, 2, list())
		const operation = startDrag(dnd, first)
		dnd.navigate('right')
		expect(operation.over.peek()?.containerId).toBe('b')
	})
})
