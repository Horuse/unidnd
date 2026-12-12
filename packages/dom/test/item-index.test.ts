import { afterEach, describe, expect, it } from 'bun:test'

import { DomContainer, DomItem } from '../src/entities'
import { grid } from '../src/strategies/grid'
import { list } from '../src/strategies/list'
import { target } from '../src/strategies/target'

function makeItem(id: string, index?: number): DomItem {
	const element = document.createElement('div')
	const content = document.createElement('div')
	element.append(content)
	document.body.append(element)
	return new DomItem({ id, element, content, index })
}

function makeContainer(strategy: DomContainer['options']['strategy']): DomContainer {
	const element = document.createElement('div')
	document.body.append(element)
	return new DomContainer({ id: 'c', element, strategy })
}

afterEach(() => {
	document.body.innerHTML = ''
})

describe('item index', () => {
	it('is 0 when the item has none', () => {
		expect(makeItem('a').index).toBe(0)
	})

	it('rejects an index that is not an integer', () => {
		expect(() => makeItem('a', 1.5)).toThrow(TypeError)
		expect(() => makeItem('a', Number.NaN)).toThrow(TypeError)
	})

	it('lets a target container hold items without an index', () => {
		const container = makeContainer(target())
		container.addItem(makeItem('a'))
		expect(() =>
			container.strategy().createSession({
				container,
				item: { id: 'x', type: undefined, data: undefined },
				rect: { x: 0, y: 0, width: 10, height: 10 },
				isOrigin: false,
				originContainerId: 'c'
			})
		).not.toThrow()
	})

	it('makes a list refuse items without an index when a drag starts', () => {
		const container = makeContainer(list())
		container.addItem(makeItem('a'))
		expect(() =>
			container.strategy().createSession({
				container,
				item: { id: 'x', type: undefined, data: undefined },
				rect: { x: 0, y: 0, width: 10, height: 10 },
				isOrigin: false,
				originContainerId: 'c'
			})
		).toThrow(/needs an "index" in a list container/)
	})

	it('makes a grid refuse items without an index when a drag starts', () => {
		const container = makeContainer(grid())
		container.addItem(makeItem('a'))
		expect(() =>
			container.strategy().createSession({
				container,
				item: { id: 'x', type: undefined, data: undefined },
				rect: { x: 0, y: 0, width: 10, height: 10 },
				isOrigin: false,
				originContainerId: 'c'
			})
		).toThrow(/needs an "index" in a grid container/)
	})
})
