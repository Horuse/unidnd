import { afterEach, describe, expect, it } from 'bun:test'

import { closestCenter } from '@unidnd/core'

import { DomDnd, DomItem, list } from '../src'

const rects = new WeakMap<Element, DOMRect>()

Element.prototype.getBoundingClientRect = function (this: Element): DOMRect {
	return rects.get(this) ?? new DOMRect(0, 0, 0, 0)
}

// eslint-disable-next-line @typescript-eslint/unbound-method
const original = document.elementsFromPoint

afterEach(() => {
	document.body.innerHTML = ''
	document.elementsFromPoint = original
})

function box(x: number, y: number, width: number, height: number): HTMLElement {
	const element = document.createElement('div')
	rects.set(element, new DOMRect(x, y, width, height))
	return element
}

function setup() {
	const dnd = new DomDnd({ plugins: [], collision: closestCenter, animation: { drop: 0 } })
	const roots = { a: box(0, 0, 100, 200), b: box(200, 0, 100, 200) }
	let first: DomItem | undefined
	for (const [id, left] of [
		['a', 0],
		['b', 200]
	] as const) {
		const root = roots[id]
		document.body.append(root)
		const container = dnd.addContainer({ id, element: root, strategy: list() })
		for (let i = 0; i < 2; i++) {
			const slot = box(left, i * 60, 100, 50)
			Object.defineProperty(slot, 'offsetHeight', { value: 50 })
			const content = box(left, i * 60, 100, 50)
			slot.append(content)
			root.append(slot)
			const item = new DomItem({ id: `${id}${i}`, element: slot, content, index: i })
			dnd.addItem(container, item)
			first ??= item
		}
	}
	return { dnd, roots, first }
}

describe('the container under the pointer', () => {
	it('wins over an earlier container when the collision always hits', () => {
		const { dnd, roots, first } = setup()
		document.elementsFromPoint = () => [roots.b]
		if (!first) throw new Error('no item')
		dnd.start({
			item: first,
			pointer: { x: 50, y: 25 },
			rect: { x: 0, y: 0, width: 100, height: 50 },
			mode: 'pointer'
		})
		dnd.move({ x: 250, y: 25 }, { x: 200, y: 0 })
		expect(dnd.manager.operation.peek()?.over.peek()?.containerId).toBe('b')
	})

	it('finds the container of a child element', () => {
		const { dnd, roots, first } = setup()
		const child = document.createElement('div')
		roots.b.append(child)
		document.elementsFromPoint = () => [child]
		if (!first) throw new Error('no item')
		dnd.start({
			item: first,
			pointer: { x: 50, y: 25 },
			rect: { x: 0, y: 0, width: 100, height: 50 },
			mode: 'pointer'
		})
		dnd.move({ x: 250, y: 25 }, { x: 200, y: 0 })
		expect(dnd.manager.operation.peek()?.over.peek()?.containerId).toBe('b')
	})

	it('asks the topmost container first', () => {
		const { dnd, roots, first } = setup()
		document.elementsFromPoint = () => [roots.a, roots.b]
		if (!first) throw new Error('no item')
		dnd.start({
			item: first,
			pointer: { x: 50, y: 25 },
			rect: { x: 0, y: 0, width: 100, height: 50 },
			mode: 'pointer'
		})
		dnd.move({ x: 250, y: 25 }, { x: 200, y: 0 })
		expect(dnd.manager.operation.peek()?.over.peek()?.containerId).toBe('a')
	})
})
