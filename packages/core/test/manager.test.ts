import { describe, expect, it } from 'bun:test'

import type { Rect } from '../src/geometry'
import { rect } from '../src/geometry'
import type { Animator, DropEvent } from '../src/manager'
import { setup } from './fakes'

const start: { itemId: string; pointer: { x: number; y: number }; rect: Rect } = {
	itemId: 'dragged',
	pointer: { x: 10, y: 10 },
	rect: rect(0, 0, 40, 40)
}

describe('DragManager', () => {
	it('creates sessions only for containers that accept the item', () => {
		const { manager } = setup({ acceptsB: false })
		const operation = manager.start(start)
		expect([...(operation?.sessions.keys() ?? [])]).toEqual(['a'])
	})

	it('selects the target with collision and exposes placement and displacement', () => {
		const { manager } = setup()
		const operation = manager.start(start)
		manager.move({ x: 130, y: 10 }, { x: 110, y: 10 })
		expect(operation?.over.value).toEqual({
			containerId: 'a',
			target: { index: 1 }
		})
		manager.move({ x: 30, y: 10 }, { x: 10, y: 10 })
		expect(operation?.placement.value?.rect).toEqual(rect(0, 0, 50, 50))
		expect(operation?.size.value).toEqual({ width: 50, height: 50 })
		expect(operation?.displacement.value.get('other')).toEqual({
			x: 100,
			y: 0
		})
	})

	it('emits dragover only when the target changes', () => {
		const { manager } = setup()
		const overs: unknown[] = []
		manager.events.on('dragover', ({ over }) => overs.push(over))
		manager.start(start)
		manager.move({ x: 0, y: 0 }, { x: 110, y: 10 })
		manager.move({ x: 0, y: 0 }, { x: 115, y: 10 })
		manager.move({ x: 0, y: 0 }, { x: 110, y: 210 })
		expect(overs).toEqual([
			{ containerId: 'a', target: { index: 1 } },
			{ containerId: 'b', target: { index: 1 } }
		])
	})

	it('gives the data of both containers in the drop event', async () => {
		const { manager } = setup({ data: { a: { name: 'from' }, b: { name: 'to' } } })
		const drops: DropEvent[] = []
		manager.events.on('drop', (e) => drops.push(e))
		manager.start(start)
		manager.move({ x: 0, y: 0 }, { x: 110, y: 210 })
		await manager.drop()
		expect(drops[0]?.source.data).toEqual({ name: 'from' })
		expect(drops[0]?.target.data).toEqual({ name: 'to' })
	})

	it('drops with the strategy result and disposes the sessions', async () => {
		const { manager, log } = setup()
		const drops: DropEvent[] = []
		manager.events.on('drop', (e) => drops.push(e))
		manager.start(start)
		manager.move({ x: 0, y: 0 }, { x: 110, y: 210 })
		await manager.drop()
		expect(drops[0]?.target).toEqual({
			kind: 'fake',
			containerId: 'b',
			result: 1,
			data: undefined
		})
		expect(drops[0]?.source).toEqual({
			kind: 'fake',
			containerId: 'a',
			target: { index: 0 },
			data: undefined
		})
		expect(log.toSorted()).toEqual(['dispose:a', 'dispose:b'])
		expect(manager.operation.value).toBeNull()
	})

	it('drop without a target cancels and returns to the origin', async () => {
		const seen: unknown[] = []
		const animator: Animator = {
			drop: () => Promise.resolve(),
			cancel: (operation) => {
				seen.push(operation.over.peek())
				return Promise.resolve()
			}
		}
		const { manager } = setup({ animator })
		let ended = false
		manager.events.on('dragend', ({ drop }) => {
			ended = drop === null
		})
		manager.start(start)
		manager.move({ x: 0, y: 0 }, { x: 900, y: 900 })
		await manager.drop()
		expect(seen).toEqual([{ containerId: 'a', target: { index: 0 } }])
		expect(ended).toBe(true)
	})

	it('navigate asks the strategy of the current container', () => {
		const { manager } = setup()
		const operation = manager.start(start)
		manager.navigate('right')
		expect(operation?.over.value).toEqual({
			containerId: 'a',
			target: { index: 1 }
		})
		manager.navigate('right')
		expect(operation?.over.value).toEqual({
			containerId: 'a',
			target: { index: 1 }
		})
	})

	it('applies modifiers to the ghost position', () => {
		const { manager } = setup()
		manager.modifiers = [({ position }) => ({ x: position.x, y: 0 })]
		const operation = manager.start(start)
		manager.move({ x: 0, y: 0 }, { x: 50, y: 70 })
		expect(operation?.position.value).toEqual({ x: 50, y: 0 })
	})
})
