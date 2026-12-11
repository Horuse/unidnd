import { describe, expect, it } from 'bun:test'

import { moveBetween, moveItem } from '../src/move'

describe('moveItem', () => {
	it('moves a string item forward and backward', () => {
		expect(moveItem(['a', 'b', 'c', 'd'], { id: 'a', index: 2 })).toEqual(['b', 'c', 'a', 'd'])
		expect(moveItem(['a', 'b', 'c', 'd'], { id: 'd', index: 1 })).toEqual(['a', 'd', 'b', 'c'])
	})

	it('moves an object item by id', () => {
		const items = [{ id: '1' }, { id: '2' }, { id: '3' }]
		expect(moveItem(items, { id: '1', index: 2 }).map((i) => i.id)).toEqual(['2', '3', '1'])
	})

	it('does not change the source and copies it for an unknown id', () => {
		const items = ['a', 'b']
		expect(moveItem(items, { id: 'a', index: 1 })).not.toBe(items)
		expect(items).toEqual(['a', 'b'])
		expect(moveItem(items, { id: 'x', index: 0 })).toEqual(items)
	})
})

describe('moveBetween', () => {
	const columns = { todo: [{ id: '1' }, { id: '2' }], done: [{ id: '3' }] }

	it('moves an item to another container', () => {
		const next = moveBetween(columns, { id: '2', to: 'done', index: 0 })
		expect(next.todo?.map((i) => i.id)).toEqual(['1'])
		expect(next.done?.map((i) => i.id)).toEqual(['2', '3'])
	})

	it('reorders inside one container', () => {
		const next = moveBetween(columns, { id: '1', to: 'todo', index: 1 })
		expect(next.todo?.map((i) => i.id)).toEqual(['2', '1'])
	})

	it('does not change the source and ignores unknown ids', () => {
		moveBetween(columns, { id: '1', to: 'done', index: 0 })
		expect(columns.todo).toHaveLength(2)
		expect(moveBetween(columns, { id: 'x', to: 'done', index: 0 })).toEqual(columns)
		expect(moveBetween(columns, { id: '1', to: 'nope', index: 0 })).toEqual(columns)
	})
})
