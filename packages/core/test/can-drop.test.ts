import { describe, expect, it } from 'bun:test'

import { cursorOver } from '../src/collision'
import { rect } from '../src/geometry'
import { DragManager } from '../src/manager'
import type { DropCheck } from '../src/strategy'
import type { Slot } from './fakes'
import { container, fakeStrategy, item } from './fakes'

const start = { itemId: 'dragged', pointer: { x: 150, y: 10 }, rect: rect(100, 0, 40, 40) }

function setup(canDrop: (check: DropCheck) => boolean) {
	const log: string[] = []
	const manager = new DragManager({ collision: cursorOver })
	manager.registerContainer({
		...container('a', fakeStrategy(log, 1)),
		canDrop
	})
	manager.registerItem(item('dragged', 'a'))
	return manager
}

const onlyForward = ({ from, place }: DropCheck) =>
	// eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
	from.place !== null && (place as Slot).index >= from.place.index

describe('canDrop', () => {
	it('ignores the zones that the rule rejects', () => {
		const manager = setup(onlyForward)
		const operation = manager.start(start)
		manager.move({ x: 10, y: 10 }, { x: 0, y: 0 })
		expect(operation?.over.value).toBeNull()
		manager.move({ x: 150, y: 10 }, { x: 100, y: 0 })
		expect(operation?.over.value?.place).toEqual({ index: 1 })
	})

	it('gives the item, the source and the target to the rule', () => {
		const checks: DropCheck[] = []
		const manager = setup((check) => {
			checks.push(check)
			return true
		})
		manager.start(start)
		manager.move({ x: 10, y: 10 }, { x: 0, y: 0 })
		expect(checks[0]?.item.id).toBe('dragged')
		expect(checks[0]?.from).toMatchObject({
			kind: 'fake',
			containerId: 'a',
			place: { index: 1 }
		})
		expect(checks[0]?.to).toEqual({ containerId: 'a', data: undefined })
		expect(checks[0]?.place).toEqual({ index: 0 })
	})

	it('never rejects the start place of the item', () => {
		const manager = setup(() => false)
		const operation = manager.start(start)
		manager.move({ x: 150, y: 10 }, { x: 100, y: 0 })
		expect(operation?.over.value?.place).toEqual({ index: 1 })
	})

	it('does not move the keyboard to a rejected target', () => {
		const manager = setup(onlyForward)
		const operation = manager.start(start)
		expect(manager.navigate('left')).toBe(false)
		expect(operation?.over.value?.place).toEqual({ index: 1 })
	})

	it('ignores moveTo for a rejected target', () => {
		const manager = setup(onlyForward)
		const operation = manager.start(start)
		manager.moveTo('a', { index: 0 })
		expect(operation?.over.value?.place).toEqual({ index: 1 })
	})
})
