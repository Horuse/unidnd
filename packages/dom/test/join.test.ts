import { afterEach, describe, expect, it } from 'bun:test'

import { DomDnd, DomItem, list } from '../src'

afterEach(() => {
	document.body.innerHTML = ''
})

function started() {
	const dnd = new DomDnd({ plugins: [], animation: { drop: 0 } })
	const root = document.createElement('div')
	document.body.append(root)
	const container = dnd.addContainer({ id: 'a', element: root, strategy: list() })
	const slot = document.createElement('div')
	const content = document.createElement('div')
	slot.append(content)
	root.append(slot)
	const item = new DomItem({ id: 'a0', element: slot, content, index: 0 })
	dnd.addItem(container, item)
	dnd.start({
		item,
		pointer: { x: 5, y: 5 },
		rect: { x: 0, y: 0, width: 10, height: 10 },
		mode: 'pointer'
	})
	return dnd
}

describe('containers that appear during a drag', () => {
	it('get a session only when their element is set', () => {
		const dnd = started()
		const late = dnd.addContainer({ id: 'late', strategy: list() })
		expect(dnd.manager.operation.peek()?.sessions.has('late')).toBe(false)
		late.element = document.createElement('div')
		expect(dnd.manager.operation.peek()?.sessions.has('late')).toBe(true)
	})

	it('do not break the keyboard move or the drop', async () => {
		const dnd = started()
		dnd.addContainer({ id: 'late', strategy: list() })
		expect(() => dnd.manager.navigate('down')).not.toThrow()
		await dnd.manager.cancel()
	})
})

describe('containers without an element at the start of a drag', () => {
	it('do not stop the drag from starting', () => {
		const dnd = new DomDnd({ plugins: [], animation: { drop: 0 } })
		dnd.addContainer({ id: 'empty', strategy: list() })
		const root = document.createElement('div')
		document.body.append(root)
		const container = dnd.addContainer({ id: 'a', element: root, strategy: list() })
		const slot = document.createElement('div')
		const content = document.createElement('div')
		slot.append(content)
		root.append(slot)
		const item = new DomItem({ id: 'a0', element: slot, content, index: 0 })
		dnd.addItem(container, item)
		let ok = false
		expect(() => {
			ok = dnd.start({
				item,
				pointer: { x: 5, y: 5 },
				rect: { x: 0, y: 0, width: 10, height: 10 },
				mode: 'pointer'
			})
		}).not.toThrow()
		expect(ok).toBe(true)
		expect(dnd.manager.operation.peek()?.sessions.has('empty')).toBe(false)
	})
})
