import { afterEach, beforeAll, describe, expect, it } from 'bun:test'

import type { PlaceCheck } from '@unidnd/core'

import { asDomContainer, DomDnd, DomItem, list } from '../src'

const rects = new WeakMap<Element, DOMRect>()

beforeAll(() => {
	Element.prototype.getBoundingClientRect = function (this: Element): DOMRect {
		return rects.get(this) ?? new DOMRect(0, 0, 0, 0)
	}
})

const created: DomDnd[] = []

afterEach(() => {
	for (const dnd of created.splice(0)) dnd.destroy()
	document.body.innerHTML = ''
})

function box(x: number, y: number, width: number, height: number): HTMLElement {
	const el = document.createElement('div')
	rects.set(el, new DOMRect(x, y, width, height))
	return el
}

interface Column {
	left?: number
	top?: number
	count: number
	type?: string
	strategy?: ReturnType<typeof list>
}

function addColumn(dnd: DomDnd, id: string, options: Column) {
	const { left = 0, top = 0, count, type, strategy = list() } = options
	const root = box(left, top, 100, 400)
	document.body.append(root)
	const container = dnd.addContainer({ id, element: root, strategy })
	const items: DomItem[] = []
	for (let i = 0; i < count; i++) {
		const slot = box(left, top + i * 60, 100, 50)
		Object.defineProperty(slot, 'offsetHeight', { value: 50 })
		const content = box(left, top + i * 60, 100, 50)
		slot.append(content)
		root.append(slot)
		const item = new DomItem({ id: `${id}${i}`, element: slot, content, index: i, type })
		dnd.addItem(container, item)
		items.push(item)
	}
	return { container, items }
}

function setOptions(
	dnd: DomDnd,
	id: string,
	options: Partial<ReturnType<typeof asDomContainer>['options']>
) {
	const container = dnd.manager.getContainer(id)
	if (!container) throw new Error('no container')
	Object.assign(asDomContainer(container).options, options)
}

const END = { index: Number.POSITIVE_INFINITY }
const atEnd = ({ origin }: PlaceCheck) => origin ?? END

function keyboardDrag(dnd: DomDnd, item: DomItem | undefined) {
	if (!item) throw new Error('no item')
	dnd.start({
		item,
		pointer: { x: 50, y: 25 },
		rect: { x: 0, y: 0, width: 100, height: 50 },
		mode: 'keyboard'
	})
	const operation = dnd.manager.operation.peek()
	if (!operation) throw new Error('no operation')
	return operation
}

const newDnd = () => {
	const dnd = new DomDnd({ plugins: [], visuals: { fly: false, collapse: false } })
	created.push(dnd)
	return dnd
}

describe('a keyboard drag into a container that placeAt fixes', () => {
	it('keeps the container when the page scrolls during the flight', () => {
		const dnd = newDnd()
		const a = addColumn(dnd, 'a', { count: 1 })
		addColumn(dnd, 'b', { left: 200, count: 30 })
		setOptions(dnd, 'b', { placeAt: atEnd })
		const operation = keyboardDrag(dnd, a.items[0])
		dnd.navigate('right')
		expect(operation.over.peek()).toEqual({
			containerId: 'b',
			place: { index: 30 }
		})
		window.dispatchEvent(new Event('scroll'))
		expect(operation.over.peek()?.containerId).toBe('b')
	})

	it('keeps the container after a scroll without placeAt as well', () => {
		const dnd = newDnd()
		const a = addColumn(dnd, 'a', { count: 1 })
		addColumn(dnd, 'b', { left: 200, count: 30 })
		const operation = keyboardDrag(dnd, a.items[0])
		dnd.navigate('right')
		const before = operation.over.peek()
		window.dispatchEvent(new Event('scroll'))
		expect(operation.over.peek()).toEqual(before)
	})

	it('still selects by the pointer after a scroll in a pointer drag', () => {
		const dnd = newDnd()
		const a = addColumn(dnd, 'a', { count: 2 })
		addColumn(dnd, 'b', { left: 200, count: 3 })
		const first = a.items[0]
		if (!first) throw new Error('no item')
		dnd.start({
			item: first,
			pointer: { x: 50, y: 25 },
			rect: { x: 0, y: 0, width: 100, height: 50 },
			mode: 'pointer'
		})
		dnd.manager.moveTo('b', { index: 1 })
		window.dispatchEvent(new Event('scroll'))
		expect(dnd.manager.operation.peek()?.over.peek()?.containerId).toBe('a')
	})

	it('drops at the end of the full list when the list has a virtualizer', async () => {
		const dnd = newDnd()
		const a = addColumn(dnd, 'a', { count: 1 })
		addColumn(dnd, 'b', { left: 200, count: 4, strategy: list({ count: () => 50 }) })
		setOptions(dnd, 'b', { placeAt: atEnd })
		keyboardDrag(dnd, a.items[0])
		dnd.navigate('right')
		const drops: unknown[] = []
		dnd.manager.events.on('drop', (e) => drops.push([e.to.containerId, e.to.place]))
		await dnd.manager.drop()
		expect(drops).toEqual([['b', { index: 50 }]])
	})
})

describe('a keyboard drag across several containers with placeAt', () => {
	it('passes through a fixed middle container to the last one', () => {
		const dnd = newDnd()
		const a = addColumn(dnd, 'a', { count: 1 })
		addColumn(dnd, 'b', { left: 200, count: 3 })
		addColumn(dnd, 'c', { left: 400, count: 3 })
		setOptions(dnd, 'b', { placeAt: atEnd })
		const operation = keyboardDrag(dnd, a.items[0])
		dnd.navigate('right')
		expect(operation.over.peek()).toEqual({ containerId: 'b', place: { index: 3 } })
		dnd.navigate('right')
		expect(operation.over.peek()?.containerId).toBe('c')
	})

	it('returns to the start place when the key goes back', () => {
		const dnd = newDnd()
		const a = addColumn(dnd, 'a', { count: 3 })
		addColumn(dnd, 'b', { left: 200, count: 3 })
		setOptions(dnd, 'b', { placeAt: atEnd })
		const operation = keyboardDrag(dnd, a.items[1])
		dnd.navigate('right')
		expect(operation.over.peek()?.containerId).toBe('b')
		dnd.navigate('left')
		expect(operation.over.peek()?.containerId).toBe('a')
	})

	it('skips a container whose end place canDrop rejects', () => {
		const dnd = newDnd()
		const a = addColumn(dnd, 'a', { count: 1 })
		addColumn(dnd, 'b', { left: 200, count: 3 })
		addColumn(dnd, 'c', { left: 400, count: 3 })
		setOptions(dnd, 'b', { placeAt: atEnd, canDrop: () => false })
		const operation = keyboardDrag(dnd, a.items[0])
		dnd.navigate('right')
		expect(operation.over.peek()?.containerId).toBe('c')
	})

	it('skips a disabled container', () => {
		const dnd = newDnd()
		const a = addColumn(dnd, 'a', { count: 1 })
		addColumn(dnd, 'b', { left: 200, count: 3 })
		addColumn(dnd, 'c', { left: 400, count: 3 })
		setOptions(dnd, 'b', { placeAt: atEnd, disabled: true })
		const operation = keyboardDrag(dnd, a.items[0])
		dnd.navigate('right')
		expect(operation.over.peek()?.containerId).toBe('c')
	})

	it('ends in the fixed container after a back and forth', () => {
		const dnd = newDnd()
		const a = addColumn(dnd, 'a', { count: 2 })
		addColumn(dnd, 'b', { left: 200, count: 4 })
		setOptions(dnd, 'b', { placeAt: atEnd })
		const operation = keyboardDrag(dnd, a.items[0])
		for (const key of ['right', 'left', 'right', 'left', 'right'] as const) dnd.navigate(key)
		expect(operation.over.peek()).toEqual({ containerId: 'b', place: { index: 4 } })
	})
})

describe('a keyboard drag and the rules of placeAt', () => {
	it('fixes only the items that the rule names', () => {
		const dnd = newDnd()
		const a = addColumn(dnd, 'a', { count: 1, type: 'fixed' })
		addColumn(dnd, 'b', { left: 200, count: 3 })
		setOptions(dnd, 'b', {
			placeAt: ({ item }) => (item.type === 'fixed' ? END : null)
		})
		const operation = keyboardDrag(dnd, a.items[0])
		dnd.navigate('right')
		expect(operation.over.peek()).toEqual({ containerId: 'b', place: { index: 3 } })
		expect(dnd.manager.navigate('up')).toBe(false)
	})

	it('lets the keys reorder when placeAt returns null', () => {
		const dnd = newDnd()
		const a = addColumn(dnd, 'a', { count: 1, type: 'free' })
		addColumn(dnd, 'b', { left: 200, count: 3 })
		setOptions(dnd, 'b', { placeAt: ({ item }) => (item.type === 'fixed' ? END : null) })
		const operation = keyboardDrag(dnd, a.items[0])
		dnd.navigate('right')
		const entered = operation.over.peek()
		expect(entered?.containerId).toBe('b')
		expect(dnd.manager.navigate('down')).toBe(true)
		expect(operation.over.peek()).not.toEqual(entered)
	})

	it('emits one cancel event and no drop when the keyboard cancels', async () => {
		const dnd = newDnd()
		const a = addColumn(dnd, 'a', { count: 1 })
		addColumn(dnd, 'b', { left: 200, count: 3 })
		setOptions(dnd, 'b', { placeAt: atEnd })
		keyboardDrag(dnd, a.items[0])
		dnd.navigate('right')
		const seen: string[] = []
		dnd.manager.events.on('drop', () => seen.push('drop'))
		dnd.manager.events.on('cancel', () => seen.push('cancel'))
		dnd.manager.events.on('dragend', () => seen.push('dragend'))
		await dnd.manager.cancel()
		expect(seen).toEqual(['cancel', 'dragend'])
	})
})
