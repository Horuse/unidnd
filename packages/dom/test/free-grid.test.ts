import { describe, expect, it } from 'bun:test'

import type { GridItem } from '@unidnd/core'

import { DomDnd, DomItem, freeGrid, grid, list, target } from '../src'

const rects = new WeakMap<Element, DOMRect>()
Element.prototype.getBoundingClientRect = function (this: Element): DOMRect {
	return rects.get(this) ?? new DOMRect(0, 0, 0, 0)
}

describe('the keyboard and containers', () => {
	it('freeGrid is not a place that the keyboard moves an item into, and the others are', () => {
		expect(freeGrid({ columns: 4, items: () => [] }).keyboardAcross).toBe(false)
		expect(list().keyboardAcross).not.toBe(false)
		expect(grid().keyboardAcross).not.toBe(false)
		expect(target().keyboardAcross).not.toBe(false)
	})
})

describe('freeGrid()', () => {
	it('pushes a hit item and drops on the cell', async () => {
		let items: GridItem[] = [
			{ id: 'a', col: 0, row: 0, w: 1, h: 1 },
			{ id: 'b', col: 1, row: 0, w: 1, h: 1 }
		]
		const strategy = freeGrid({ columns: 4, items: () => items })
		const dnd = new DomDnd({
			plugins: [],
			animation: { drop: { duration: 0, easing: 'linear' } }
		})

		const root = document.createElement('div')
		root.style.gridAutoRows = '100px'
		Object.defineProperty(root, 'clientWidth', { value: 400 })
		rects.set(root, new DOMRect(0, 0, 400, 400))
		document.body.append(root)
		const container = dnd.addContainer({ id: 'grid', element: root, strategy })

		const doms = items.map((gridItem, index) => {
			const el = document.createElement('div')
			rects.set(el, new DOMRect(gridItem.col * 100, 0, 100, 100))
			root.append(el)
			const dom = new DomItem({ id: gridItem.id, element: el, content: el, index })
			dnd.addItem(container, dom)
			return dom
		})

		const dropped: unknown[] = []
		dnd.manager.events.on('drop', (e) => {
			dropped.push(e.to.place)
		})

		const a = doms[0]
		if (!a) throw new Error('no item')
		dnd.start({
			item: a,
			pointer: { x: 50, y: 50 },
			rect: { x: 0, y: 0, width: 100, height: 100 },
			mode: 'pointer'
		})
		dnd.move({ x: 150, y: 50 }, { x: 100, y: 0 })

		const operation = dnd.manager.operation.value
		expect(operation?.over.value?.place).toEqual({ col: 1, row: 0 })
		expect(operation?.displacement.value.get('b')).toEqual({ x: 100, y: 0 })

		await dnd.manager.drop()
		expect(dropped).toEqual([{ col: 1, row: 0 }])
		items = strategy.apply(items, 'a', { col: 1, row: 0 })
		expect(items.find((i) => i.id === 'a')).toMatchObject({ col: 1, row: 0 })
		expect(items.find((i) => i.id === 'b')).toMatchObject({ col: 2, row: 0 })
	})
})
