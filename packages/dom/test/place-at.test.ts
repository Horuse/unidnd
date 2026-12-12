import { afterEach, beforeAll, describe, expect, it } from 'bun:test'

import type { PlaceCheck, Strategy } from '@unidnd/core'

import { asDomContainer, DomDnd, DomItem, grid, list } from '../src'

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

function startDrag(
	dnd: DomDnd,
	item: DomItem | undefined,
	mode: 'pointer' | 'keyboard' = 'pointer'
) {
	if (!item) throw new Error('no item')
	dnd.start({
		item,
		pointer: { x: 50, y: 25 },
		rect: { x: 0, y: 0, width: 100, height: 50 },
		mode
	})
	const operation = dnd.manager.operation.peek()
	if (!operation) throw new Error('no operation')
	return operation
}

/** New items go to the end. Own items stay where they are. */
const append = ({ origin }: PlaceCheck) => origin ?? { index: Number.POSITIVE_INFINITY }

function place(dnd: DomDnd, id: string) {
	const container = dnd.manager.getContainer(id)
	if (!container) throw new Error('no container')
	asDomContainer(container).options.placeAt = append
}

for (const [name, strategy] of [
	['list', list()],
	['grid', grid()]
] as const) {
	describe(`placeAt on a ${name}`, () => {
		it('puts an item from another container at the end, wherever the pointer is', () => {
			const dnd = new DomDnd({ plugins: [] })
			const [first] = addList(dnd, 'a', 0, 2, strategy)
			addList(dnd, 'b', 200, 5, strategy)
			place(dnd, 'b')
			const operation = startDrag(dnd, first)
			dnd.manager.move({ x: 250, y: 10 }, { x: 200, y: 0 })
			expect(operation.over.peek()).toEqual({ containerId: 'b', place: { index: 5 } })
		})

		it('works in the empty part of the container', () => {
			const dnd = new DomDnd({ plugins: [] })
			const [first] = addList(dnd, 'a', 0, 2, strategy)
			addList(dnd, 'b', 200, 0, strategy)
			place(dnd, 'b')
			const operation = startDrag(dnd, first)
			dnd.manager.move({ x: 250, y: 390 }, { x: 200, y: 360 })
			expect(operation.over.peek()).toEqual({ containerId: 'b', place: { index: 0 } })
		})

		it('keeps its own item in place with the keyboard, and the item can leave', () => {
			const dnd = new DomDnd({ plugins: [] })
			addList(dnd, 'a', 0, 2, strategy)
			const items = addList(dnd, 'b', 200, 4, strategy)
			place(dnd, 'b')
			const operation = startDrag(dnd, items[1])
			for (const key of ['up', 'down', 'home', 'end'] as const) {
				expect(dnd.manager.navigate(key)).toBe(false)
			}
			dnd.navigate('left')
			expect(operation.over.peek()?.containerId).toBe('a')
		})
	})
}

describe('placeAt on a list with a virtualizer', () => {
	it('clamps to the end of the full list, not of the rendered part', () => {
		const dnd = new DomDnd({ plugins: [] })
		const [first] = addList(dnd, 'a', 0, 2, list())
		addList(dnd, 'b', 200, 3, list({ count: () => 40 }))
		place(dnd, 'b')
		const operation = startDrag(dnd, first)
		dnd.manager.moveTo('b', { index: 0 })
		expect(operation.over.peek()?.place).toEqual({ index: 40 })
	})
})

describe('the keyboard and an empty container', () => {
	for (const fixed of [true, false]) {
		it(`enters it ${fixed ? 'with' : 'without'} placeAt`, () => {
			const dnd = new DomDnd({ plugins: [] })
			const [first] = addList(dnd, 'a', 0, 2, list())
			addList(dnd, 'b', 200, 0, list())
			if (fixed) place(dnd, 'b')
			const operation = startDrag(dnd, first)
			dnd.navigate('right')
			expect(operation.over.peek()?.containerId).toBe('b')
		})
	}
})

describe('an item of a container that does not let it drag', () => {
	it('is disabled, so the sensors ignore it', () => {
		const dnd = new DomDnd({ plugins: [] })
		const [first] = addList(dnd, 'a', 0, 2, list())
		const container = first?.container
		if (!first || !container) throw new Error('no item')
		expect(first.disabled()).toBe(false)
		container.options.disabled = true
		expect(first.disabled()).toBe(true)
		container.options.disabled = false
		container.options.canDrag = false
		expect(first.disabled()).toBe(true)
		container.options.canDrag = 'inside'
		expect(first.disabled()).toBe(false)
	})
})

describe('the keyboard and placeAt, full drag', () => {
	it('enters a filled container at its end and drops there', async () => {
		const dnd = new DomDnd({ plugins: [], visuals: { fly: false, collapse: false } })
		const [first] = addList(dnd, 'a', 0, 1, list())
		addList(dnd, 'b', 200, 100, list())
		place(dnd, 'b')
		const operation = startDrag(dnd, first, 'keyboard')
		dnd.navigate('right')
		expect(operation.over.peek()).toEqual({ containerId: 'b', place: { index: 100 } })
		const drops: unknown[] = []
		dnd.manager.events.on('drop', (e) => drops.push(e.to.place))
		await dnd.manager.drop()
		expect(drops).toEqual([{ index: 100 }])
	})
})
