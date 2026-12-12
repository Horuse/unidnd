import { afterEach, describe, expect, it } from 'bun:test'

import { DomDnd, DomItem, dwell, list } from '../src'

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

function setup() {
	const dnd = new DomDnd({ plugins: [], animation: { drop: 0 } })
	const root = document.createElement('div')
	root.getBoundingClientRect = () => new DOMRect(0, 0, 100, 100)
	document.body.append(root)
	const container = dnd.addContainer({ id: 'a', element: root, strategy: list() })
	const slot = document.createElement('div')
	slot.getBoundingClientRect = () => new DOMRect(0, 0, 100, 50)
	const content = document.createElement('div')
	slot.append(content)
	root.append(slot)
	const item = new DomItem({ id: 'a0', element: slot, content, index: 0 })
	dnd.addItem(container, item)
	const target = document.createElement('div')
	target.getBoundingClientRect = () => new DOMRect(200, 0, 100, 40)
	document.body.append(target)
	const begin = () =>
		dnd.start({
			item,
			pointer: { x: 50, y: 25 },
			rect: { x: 0, y: 0, width: 100, height: 50 },
			mode: 'pointer'
		})
	return { dnd, target, begin }
}

function hits(...elements: HTMLElement[]) {
	document.elementsFromPoint = (x: number) => (x >= 200 ? elements : [])
}

afterEach(() => {
	Reflect.deleteProperty(document, 'elementsFromPoint')
	document.body.innerHTML = ''
})

describe('dwell', () => {
	it('fires once after the delay while the pointer stays over the element', async () => {
		const { dnd, target, begin } = setup()
		hits(target)
		let count = 0
		dwell(dnd, target, { delay: 30, onDwell: () => count++ })
		begin()
		dnd.move({ x: 250, y: 20 }, { x: 200, y: 0 })
		await wait(15)
		expect(count).toBe(0)
		await wait(40)
		dnd.move({ x: 251, y: 21 }, { x: 201, y: 1 })
		await wait(50)
		expect(count).toBe(1)
		await dnd.manager.cancel()
	})

	it('does not fire when the pointer leaves before the delay', async () => {
		const { dnd, target, begin } = setup()
		hits(target)
		let count = 0
		dwell(dnd, target, { delay: 30, onDwell: () => count++ })
		begin()
		dnd.move({ x: 250, y: 20 }, { x: 200, y: 0 })
		await wait(10)
		dnd.move({ x: 50, y: 20 }, { x: 0, y: 0 })
		await wait(50)
		expect(count).toBe(0)
		await dnd.manager.cancel()
	})

	it('fires again after the pointer leaves and comes back', async () => {
		const { dnd, target, begin } = setup()
		hits(target)
		let count = 0
		dwell(dnd, target, { delay: 20, onDwell: () => count++ })
		begin()
		dnd.move({ x: 250, y: 20 }, { x: 200, y: 0 })
		await wait(40)
		dnd.move({ x: 50, y: 20 }, { x: 0, y: 0 })
		dnd.move({ x: 250, y: 20 }, { x: 200, y: 0 })
		await wait(40)
		expect(count).toBe(2)
		await dnd.manager.cancel()
	})

	it('ignores items that it does not accept, and stops after cleanup', async () => {
		const { dnd, target, begin } = setup()
		hits(target)
		let count = 0
		dwell(dnd, target, { delay: 10, accepts: () => false, onDwell: () => count++ })
		const off = dwell(dnd, target, { delay: 10, onDwell: () => count++ })
		off()
		begin()
		dnd.move({ x: 250, y: 20 }, { x: 200, y: 0 })
		await wait(40)
		expect(count).toBe(0)
		await dnd.manager.cancel()
	})

	it('reports enter and leave, and leave when the drag ends over the element', async () => {
		const { dnd, target, begin } = setup()
		hits(target)
		const log: string[] = []
		dwell(dnd, target, {
			onEnter: () => log.push('enter'),
			onLeave: () => log.push('leave')
		})
		begin()
		dnd.move({ x: 250, y: 20 }, { x: 200, y: 0 })
		dnd.move({ x: 50, y: 20 }, { x: 0, y: 0 })
		dnd.move({ x: 250, y: 20 }, { x: 200, y: 0 })
		await dnd.manager.cancel()
		expect(log).toEqual(['enter', 'leave', 'enter', 'leave'])
	})

	it('ignores an element that another element covers at the pointer', async () => {
		const { dnd, target, begin } = setup()
		const cover = document.createElement('div')
		hits(cover)
		let count = 0
		dwell(dnd, target, { delay: 10, onDwell: () => count++ })
		begin()
		dnd.move({ x: 250, y: 20 }, { x: 200, y: 0 })
		await wait(40)
		expect(count).toBe(0)
		await dnd.manager.cancel()
	})
})
