import { afterEach, describe, expect, it } from 'bun:test'

import type { DropEvent, ListGeometry } from '@unidnd/core'
import { listCells } from '@unidnd/core'

import { DomDnd, DomItem, list } from '../src'

const rects = new WeakMap<Element, DOMRect>()

Element.prototype.getBoundingClientRect = function (this: Element): DOMRect {
	return rects.get(this) ?? new DOMRect(0, 0, 0, 0)
}

function box(x: number, y: number, width: number, height: number): HTMLElement {
	const el = document.createElement('div')
	rects.set(el, new DOMRect(x, y, width, height))
	return el
}

function setup(count: number, zones?: ListGeometry) {
	const dnd = new DomDnd({
		plugins: [],
		animation: { drop: { duration: 0, easing: 'linear' } }
	})
	const root = box(0, 0, 100, 400)
	document.body.append(root)
	const container = dnd.addContainer({ id: 'list', element: root, strategy: list({ zones }) })
	const items: DomItem[] = []
	for (let i = 0; i < count; i++) {
		const slot = box(0, i * 60, 100, 50)
		const content = box(0, i * 60, 100, 50)
		slot.append(content)
		root.append(slot)
		const item = new DomItem({ id: `i${i}`, element: slot, content, index: i })
		dnd.addItem(container, item)
		items.push(item)
	}
	return { dnd, items }
}

afterEach(() => {
	document.body.innerHTML = ''
})

describe('DomDnd with list()', () => {
	it('moves items away and drops with the insert index', async () => {
		const { dnd, items } = setup(4)
		const drops: DropEvent[] = []
		dnd.manager.events.on('drop', (e) => drops.push(e))
		const first = items[0]
		if (!first) throw new Error('no item')

		dnd.start({
			item: first,
			pointer: { x: 50, y: 25 },
			rect: { x: 0, y: 0, width: 100, height: 50 },
			mode: 'pointer'
		})
		dnd.move({ x: 50, y: 140 }, { x: 0, y: 140 })

		const operation = dnd.manager.operation.value
		expect(operation?.over.value?.place).toEqual({ index: 2 })
		expect(items[1]?.content.style.transform).toBe('translate3d(0px, -60px, 0)')
		expect(items[2]?.content.style.transform).toBe('translate3d(0px, -60px, 0)')
		expect(items[3]?.content.style.transform).toBe('')
		expect(operation?.placement.value?.rect).toEqual({ x: 0, y: 120, width: 100, height: 50 })

		await dnd.manager.drop()
		expect(drops[0]?.to.place).toEqual({ index: 2 })
	})

	it('keyboard moves one index per key', () => {
		const { dnd, items } = setup(3)
		const first = items[0]
		if (!first) throw new Error('no item')
		dnd.start({
			item: first,
			pointer: { x: 0, y: 0 },
			rect: { x: 0, y: 0, width: 100, height: 50 },
			mode: 'keyboard'
		})
		dnd.navigate('down')
		expect(dnd.manager.operation.value?.over.value?.place).toEqual({ index: 1 })
		dnd.navigate('end')
		expect(dnd.manager.operation.value?.over.value?.place).toEqual({ index: 2 })
		dnd.navigate('down')
		expect(dnd.manager.operation.value?.over.value?.place).toEqual({ index: 2 })
	})
})

const round: ListGeometry = ({ items }) =>
	items.map((item) => ({
		place: { index: item.index },
		rect: item.rect,
		contains: (p) => Math.hypot(p.x - (item.rect.x + 50), p.y - (item.rect.y + 25)) <= 10,
		path: 'M0 0'
	}))

describe('list() zone geometry', () => {
	it('cells target the index of the hovered item', () => {
		const { dnd, items } = setup(4, listCells)
		const first = items[0]
		if (!first) throw new Error('no item')
		dnd.start({
			item: first,
			pointer: { x: 50, y: 25 },
			rect: { x: 0, y: 0, width: 100, height: 50 },
			mode: 'pointer'
		})
		dnd.move({ x: 50, y: 190 }, { x: 0, y: 190 })
		expect(dnd.manager.operation.value?.over.value?.place).toEqual({ index: 3 })
		dnd.move({ x: 50, y: 85 }, { x: 0, y: 85 })
		expect(dnd.manager.operation.value?.over.value?.place).toEqual({ index: 1 })
	})

	it('a custom geometry decides the target by its own shape', () => {
		const { dnd, items } = setup(4, round)
		const first = items[0]
		if (!first) throw new Error('no item')
		dnd.start({
			item: first,
			pointer: { x: 50, y: 25 },
			rect: { x: 0, y: 0, width: 100, height: 50 },
			mode: 'pointer'
		})
		dnd.move({ x: 50, y: 85 }, { x: 0, y: 60 })
		expect(dnd.manager.operation.value?.over.value?.place).toEqual({ index: 1 })
		dnd.move({ x: 50, y: 145 }, { x: 0, y: 120 })
		expect(dnd.manager.operation.value?.over.value?.place).toEqual({ index: 2 })
		dnd.move({ x: 4, y: 145 }, { x: -46, y: 120 })
		expect(dnd.manager.operation.value?.over.value?.place).not.toEqual({ index: 2 })
	})
})

describe('list() zone shapes', () => {
	it('passes the SVG path of a shape to the zones', () => {
		const { dnd, items } = setup(3, round)
		const first = items[0]
		if (!first) throw new Error('no item')
		dnd.start({
			item: first,
			pointer: { x: 50, y: 25 },
			rect: { x: 0, y: 0, width: 100, height: 50 },
			mode: 'pointer'
		})
		const session = dnd.manager.operation.value?.sessions.get('list')
		expect(session?.zones().every((z) => typeof z.path === 'string')).toBe(true)
	})
})
