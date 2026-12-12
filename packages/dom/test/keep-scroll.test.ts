import { afterEach, describe, expect, it } from 'bun:test'

import { DomDnd, DomItem, list } from '../src'

afterEach(() => {
	document.body.innerHTML = ''
})

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

describe('scroll position after a drop', () => {
	it('keeps the vertical and the horizontal scroll until afterDrop ends', async () => {
		const root = document.createElement('div')
		document.body.append(root)
		const dnd = new DomDnd({
			plugins: [],
			animation: { drop: 0 },
			afterDrop: async () => {
				await wait(5)
				root.scrollTop = 0
				root.scrollLeft = 0
			}
		})
		const container = dnd.addContainer({ id: 'a', element: root, strategy: list() })
		const slot = document.createElement('div')
		const content = document.createElement('div')
		slot.append(content)
		root.append(slot)
		const item = new DomItem({ id: 'a0', element: slot, content, index: 0 })
		dnd.addItem(container, item)
		root.scrollTop = 40
		root.scrollLeft = 15
		dnd.start({
			item,
			pointer: { x: 5, y: 5 },
			rect: { x: 0, y: 0, width: 10, height: 10 },
			mode: 'pointer'
		})
		await dnd.manager.drop()
		await wait(30)
		expect(root.scrollTop).toBe(40)
		expect(root.scrollLeft).toBe(15)
	})
})
