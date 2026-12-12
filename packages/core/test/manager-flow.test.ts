import { describe, expect, it } from 'bun:test'

import { closestCenter, cursorOver } from '../src/collision'
import type { Rect } from '../src/geometry'
import { rect } from '../src/geometry'
import type { Animator } from '../src/manager'
import { DragManager } from '../src/manager'
import { container, fakeStrategy, item, setup } from './fakes'

const start: { itemId: string; pointer: { x: number; y: number }; rect: Rect } = {
	itemId: 'dragged',
	pointer: { x: 10, y: 10 },
	rect: rect(0, 0, 40, 40)
}
const noop = () => Promise.resolve()

function withLeave(animator: Animator) {
	const log: string[] = []
	const base = fakeStrategy(log)
	const manager = new DragManager({ animator })
	manager.registerContainer(
		container('a', {
			kind: 'fake',
			createSession: (context) => ({
				...base.createSession(context),
				leave: () => ({
					item: 'dragged',
					axis: 'y',
					size: 10,
					gap: 2,
					step: 12,
					follow: []
				})
			})
		})
	)
	manager.registerContainer(container('b', base))
	manager.registerItem(item('dragged', 'a'))
	return manager
}

describe('start', () => {
	it('refuses an unknown item', () => {
		const { manager } = setup()
		expect(manager.start({ ...start, itemId: 'nope' })).toBeNull()
	})

	it('refuses a disabled item', () => {
		const { manager } = setup()
		manager.registerItem({ ...item('off', 'a'), disabled: () => true })
		expect(manager.start({ ...start, itemId: 'off' })).toBeNull()
		expect(manager.operation.value).toBeNull()
	})

	it('refuses a second drag while one runs, and keeps the first', () => {
		const { manager } = setup()
		manager.registerItem(item('other', 'a'))
		const first = manager.start(start)
		expect(manager.start({ ...start, itemId: 'other' })).toBeNull()
		expect(manager.operation.value).toBe(first)
	})

	it('emits dragstart, unless the start is silent', () => {
		const { manager } = setup()
		let starts = 0
		manager.events.on('dragstart', () => {
			starts++
		})
		manager.start(start, { silent: true })
		manager.discard()
		manager.start(start)
		expect(starts).toBe(1)
	})

	it('does not start a drag from a disabled container', () => {
		const manager = new DragManager()
		manager.registerContainer({ ...container('a', fakeStrategy([])), disabled: () => true })
		manager.registerItem(item('dragged', 'a'))
		expect(manager.start(start)).toBeNull()
	})

	it('skips a disabled other container', () => {
		const manager = new DragManager()
		const strategy = fakeStrategy([])
		manager.registerContainer(container('a', strategy))
		manager.registerContainer({ ...container('b', strategy), disabled: () => true })
		manager.registerItem(item('dragged', 'a'))
		const operation = manager.start(start)
		expect([...(operation?.sessions.keys() ?? [])]).toEqual(['a'])
	})

	it('does not start a drag that canDrag rejects', () => {
		const manager = new DragManager()
		manager.registerContainer({ ...container('a', fakeStrategy([])), canDrag: () => false })
		manager.registerItem(item('dragged', 'a'))
		expect(manager.start(start)).toBeNull()
	})

	it('keeps the item in its container when canDrag gives inside', () => {
		const manager = new DragManager()
		const strategy = fakeStrategy([])
		manager.registerContainer({ ...container('a', strategy), canDrag: () => 'inside' })
		manager.registerContainer(container('b', strategy))
		manager.registerItem(item('dragged', 'a'))
		const operation = manager.start(start)
		manager.registerContainer(container('c', strategy))
		expect([...(operation?.sessions.keys() ?? [])]).toEqual(['a'])
	})

	it('starts again after a drag ends', async () => {
		const { manager } = setup()
		manager.start(start)
		await manager.cancel()
		expect(manager.start(start)).not.toBeNull()
	})

	it('puts the initial rect and pointer on the operation', () => {
		const { manager } = setup()
		const operation = manager.start(start)
		expect(operation?.initialRect).toEqual(start.rect)
		expect(operation?.position.value).toEqual({ x: 0, y: 0 })
		expect(operation?.pointer.value).toEqual(start.pointer)
		expect(operation?.status.value).toBe('dragging')
	})
})

describe('move and refresh', () => {
	it('ignores move and navigate without a drag', () => {
		const { manager } = setup()
		manager.move({ x: 1, y: 1 }, { x: 1, y: 1 })
		expect(manager.navigate('right')).toBe(false)
		expect(manager.operation.value).toBeNull()
	})

	it('ignores moves once the drop has begun', async () => {
		let release: (() => void) | undefined
		const animator: Animator = {
			drop: () =>
				new Promise<void>((resolve) => {
					release = resolve
				}),
			cancel: noop
		}
		const { manager } = setup({ animator })
		const operation = manager.start(start)
		manager.move({ x: 0, y: 0 }, { x: 110, y: 10 })
		const dropping = manager.drop()
		manager.move({ x: 0, y: 0 }, { x: 900, y: 900 })
		expect(operation?.over.value).toEqual({
			containerId: 'a',
			place: { index: 1 }
		})
		expect(operation?.status.value).toBe('dropping')
		release?.()
		await dropping
	})

	it('refresh selects the target again and bumps the layout counter', () => {
		const { manager } = setup()
		const operation = manager.start(start)
		manager.move({ x: 0, y: 0 }, { x: 110, y: 10 })
		const before = operation?.layout.value ?? 0
		manager.refresh()
		expect(operation?.layout.value).toBe(before + 1)
		expect(operation?.over.value).toEqual({
			containerId: 'a',
			place: { index: 1 }
		})
	})

	it('a container collision algorithm overrides the manager one', () => {
		const log: string[] = []
		const manager = new DragManager()
		const strategy = fakeStrategy(log)
		manager.registerContainer({
			...container('a', strategy),
			collision: () => cursorOver
		})
		manager.registerItem(item('dragged', 'a'))
		const operation = manager.start(start)
		manager.move({ x: 150, y: 10 }, { x: 0, y: 0 })
		expect(operation?.over.value?.place).toEqual({ index: 1 })
	})

	it('the first container with a hit wins when containers overlap', () => {
		const { manager } = setup()
		const operation = manager.start(start)
		manager.registerContainer({
			...container('c', fakeStrategy([])),
			accepts: () => true
		})
		manager.move({ x: 10, y: 10 }, { x: 0, y: 0 })
		expect(operation?.over.value?.containerId).toBe('a')
	})

	it('passes the origin bounds and ghost size to modifiers', () => {
		const { manager } = setup()
		manager.registerContainer({
			...container('a', fakeStrategy([])),
			bounds: () => rect(5, 5, 50, 50)
		})
		const seen: unknown[] = []
		manager.modifiers = [
			(context) => {
				seen.push(context.bounds, context.ghost, context.initial)
				return context.position
			}
		]
		manager.start(start)
		manager.move({ x: 0, y: 0 }, { x: 3, y: 3 })
		expect(seen).toEqual([rect(5, 5, 50, 50), { width: 50, height: 50 }, start.rect])
	})

	it('runs modifiers in order, each on the result of the one before', () => {
		const { manager } = setup()
		manager.modifiers = [
			({ position }) => ({ x: position.x + 1, y: position.y }),
			({ position }) => ({ x: position.x * 10, y: position.y })
		]
		const operation = manager.start(start)
		manager.move({ x: 0, y: 0 }, { x: 4, y: 0 })
		expect(operation?.position.value.x).toBe(50)
	})
})

describe('navigate and moveTo', () => {
	it('navigate returns false when the strategy gives no next target', () => {
		const { manager } = setup()
		manager.start(start)
		manager.navigate('right')
		expect(manager.navigate('right')).toBe(false)
	})

	it('starts a drag over the start place of the item', () => {
		const { manager } = setup()
		const operation = manager.start(start)
		expect(operation?.over.value).toEqual({ containerId: 'a', place: { index: 0 } })
	})

	it('moveTo ignores a container without a session', () => {
		const { manager } = setup({ acceptsB: false })
		const operation = manager.start(start)
		manager.moveTo('b', { index: 0 })
		expect(operation?.over.value?.containerId).toBe('a')
	})

	it('moveTo is silent on request and loud otherwise', () => {
		const { manager } = setup()
		const overs: unknown[] = []
		manager.events.on('dragover', ({ over }) => overs.push(over))
		manager.start(start)
		manager.moveTo('b', { index: 1 }, { silent: true })
		manager.moveTo('b', { index: 0 })
		expect(overs).toEqual([{ containerId: 'b', place: { index: 0 } }])
	})

	it('moveTo to the same target does not emit again', () => {
		const { manager } = setup()
		let count = 0
		manager.events.on('dragover', () => {
			count++
		})
		manager.start(start)
		manager.moveTo('b', { index: 1 })
		manager.moveTo('b', { index: 1 })
		expect(count).toBe(1)
	})
})

describe('drop and cancel order', () => {
	it('emits beforedrop, then runs the animator, then drop, then dragend', async () => {
		const order: string[] = []
		const animator: Animator = {
			drop: () => {
				order.push('animate')
				return Promise.resolve()
			},
			cancel: noop
		}
		const { manager } = setup({ animator })
		for (const name of ['beforedrop', 'drop', 'dragend'] as const) {
			manager.events.on(name, () => {
				order.push(name)
			})
		}
		manager.start(start)
		manager.move({ x: 0, y: 0 }, { x: 110, y: 10 })
		await manager.drop()
		expect(order).toEqual(['beforedrop', 'animate', 'drop', 'dragend'])
	})

	it('emits beforecancel before the animator and dragend after it', async () => {
		const order: string[] = []
		const animator: Animator = {
			drop: noop,
			cancel: () => {
				order.push('animate')
				return Promise.resolve()
			}
		}
		const { manager } = setup({ animator })
		for (const name of ['beforecancel', 'cancel', 'dragend'] as const) {
			manager.events.on(name, () => {
				order.push(name)
			})
		}
		manager.start(start)
		await manager.cancel()
		expect(order).toEqual(['beforecancel', 'animate', 'cancel', 'dragend'])
	})

	it('the drop event still carries the operation state of the moment of the drop', async () => {
		const { manager } = setup()
		const statuses: string[] = []
		manager.events.on('beforedrop', () => {
			statuses.push(manager.operation.peek()?.status.peek() ?? 'none')
		})
		manager.events.on('drop', () => {
			statuses.push(manager.operation.peek()?.status.peek() ?? 'none')
		})
		manager.start(start)
		manager.move({ x: 0, y: 0 }, { x: 110, y: 10 })
		await manager.drop()
		expect(statuses).toEqual(['dropping', 'dropping'])
	})

	it('a listener that throws does not block the drop or the next drag', async () => {
		const errors: unknown[] = []
		const { manager } = setup({ onError: (error) => errors.push(error) })
		manager.events.on('beforedrop', () => {
			throw new Error('boom')
		})
		manager.start(start)
		manager.move({ x: 0, y: 0 }, { x: 110, y: 10 })
		await manager.drop()
		expect(errors).toHaveLength(1)
		expect(manager.operation.peek()).toBeNull()
		expect(manager.start(start)).not.toBeNull()
	})

	it('asks the container under the pointer first, so a global closestCenter does not favour the first one', () => {
		const plain = setup({ collision: closestCenter })
		plain.manager.start(start)
		plain.manager.move({ x: 50, y: 250 }, { x: 0, y: 200 })
		expect(plain.manager.operation.peek()?.over.peek()?.containerId).toBe('a')

		const above = setup({ collision: closestCenter, containersAt: () => ['b'] })
		above.manager.start(start)
		above.manager.move({ x: 50, y: 250 }, { x: 0, y: 200 })
		expect(above.manager.operation.peek()?.over.peek()?.containerId).toBe('b')
	})

	it('falls back to the registration order when the containers under the pointer do not hit', () => {
		const { manager } = setup({ containersAt: () => ['missing'] })
		manager.start(start)
		manager.move({ x: 10, y: 10 }, { x: 0, y: 0 })
		expect(manager.operation.peek()?.over.peek()?.containerId).toBe('a')
	})

	it('a second drop while the first runs does nothing', async () => {
		let drops = 0
		const { manager } = setup()
		manager.events.on('drop', () => {
			drops++
		})
		manager.start(start)
		manager.move({ x: 0, y: 0 }, { x: 110, y: 10 })
		await Promise.all([manager.drop(), manager.drop()])
		expect(drops).toBe(1)
	})

	it('cancel reports a null drop and ends the operation', async () => {
		const { manager } = setup()
		const ends: unknown[] = []
		manager.events.on('dragend', ({ drop }) => ends.push(drop))
		const operation = manager.start(start)
		await manager.cancel()
		expect(ends).toEqual([null])
		expect(operation?.status.value).toBe('done')
		expect(manager.operation.value).toBeNull()
	})

	it('cancel points the placement at the origin so the ghost flies back there', async () => {
		let target: unknown
		const animator: Animator = {
			drop: noop,
			cancel: (operation) => {
				target = operation.over.peek()
				return Promise.resolve()
			}
		}
		const { manager } = setup({ animator })
		manager.start(start)
		manager.move({ x: 0, y: 0 }, { x: 110, y: 210 })
		await manager.cancel()
		expect(target).toEqual({ containerId: 'a', place: { index: 0 } })
	})

	it('discard ends the drag at once and emits nothing', () => {
		const { manager, log } = setup()
		const events: string[] = []
		for (const name of ['drop', 'dragend', 'beforedrop'] as const) {
			manager.events.on(name, () => {
				events.push(name)
			})
		}
		manager.start(start)
		manager.discard()
		expect(events).toEqual([])
		expect(log.toSorted()).toEqual(['dispose:a', 'dispose:b'])
		expect(manager.operation.value).toBeNull()
	})

	it('discard without a drag is a no-op', () => {
		const { manager } = setup()
		expect(() => {
			manager.discard()
		}).not.toThrow()
	})
})

describe('leave', () => {
	it('asks the animator to close the gap when the item drops in another container', async () => {
		const calls: string[] = []
		const manager = withLeave({
			drop: () => {
				calls.push('drop')
				return Promise.resolve()
			},
			cancel: noop,
			leave: (_operation, leave) => {
				calls.push(`leave:${leave.item}`)
				return Promise.resolve()
			}
		})
		manager.start(start)
		manager.move({ x: 0, y: 0 }, { x: 110, y: 210 })
		await manager.drop()
		expect(calls.toSorted()).toEqual(['drop', 'leave:dragged'])
	})

	it('does not close a gap when the item drops in its own container', async () => {
		let left = 0
		const manager = withLeave({
			drop: noop,
			cancel: noop,
			leave: () => {
				left++
				return Promise.resolve()
			}
		})
		manager.start(start)
		manager.move({ x: 0, y: 0 }, { x: 110, y: 10 })
		await manager.drop()
		expect(left).toBe(0)
	})

	it('waits for both the flight and the gap before it emits drop', async () => {
		const done: string[] = []
		const manager = withLeave({
			drop: () =>
				new Promise<void>((r) =>
					setTimeout(() => {
						done.push('drop')
						r()
					}, 5)
				),
			cancel: noop,
			leave: () =>
				new Promise<void>((r) =>
					setTimeout(() => {
						done.push('leave')
						r()
					}, 20)
				)
		})
		manager.events.on('drop', () => {
			done.push('event')
		})
		manager.start(start)
		manager.move({ x: 0, y: 0 }, { x: 110, y: 210 })
		await manager.drop()
		expect(done).toEqual(['drop', 'leave', 'event'])
	})
})

describe('registration', () => {
	it('an old unregister does not remove a newer item with the same id', () => {
		const { manager } = setup()
		const first = item('x', 'a')
		const off = manager.registerItem(first)
		manager.registerItem(item('x', 'b'))
		off()
		expect(manager.getItem('x')?.containerId()).toBe('b')
	})

	it('an old unregister does not remove a newer container with the same id', () => {
		const { manager } = setup()
		const strategy = fakeStrategy([])
		const off = manager.registerContainer(container('z', strategy))
		const newer = container('z', strategy)
		manager.registerContainer(newer)
		off()
		expect(manager.getContainer('z')).toBe(newer)
	})

	it('destroy drops the drag, the listeners and the registry', () => {
		const { manager } = setup()
		let events = 0
		manager.events.on('beforedrop', () => {
			events++
		})
		manager.start(start)
		manager.destroy()
		expect(manager.operation.value).toBeNull()
		expect(manager.getItem('dragged')).toBeUndefined()
		expect(manager.getContainer('a')).toBeUndefined()
		manager.events.emit('beforedrop', {
			item: { id: 'x', type: undefined, data: undefined },
			from: { kind: 'fake', containerId: 'a', place: null, data: undefined },
			to: { kind: 'fake', containerId: 'a', place: { index: 0 }, data: undefined }
		})
		expect(events).toBe(0)
	})
})

describe('a failing animator', () => {
	it('does not leave the manager stuck in the dropping state', async () => {
		const animator: Animator = {
			drop: () => Promise.reject(new Error('flight failed')),
			cancel: noop
		}
		const { manager } = setup({ animator })
		manager.start(start)
		manager.move({ x: 0, y: 0 }, { x: 110, y: 10 })
		await manager.drop().catch(() => undefined)
		expect(manager.operation.value).toBeNull()
		expect(manager.start(start)).not.toBeNull()
	})

	it('rethrows the error of the animator to the caller', async () => {
		const animator: Animator = {
			drop: () => Promise.reject(new Error('flight failed')),
			cancel: noop
		}
		const { manager } = setup({ animator })
		manager.start(start)
		manager.move({ x: 0, y: 0 }, { x: 110, y: 10 })
		let message = ''
		await manager.drop().catch((e: unknown) => {
			message = e instanceof Error ? e.message : ''
		})
		expect(message).toBe('flight failed')
	})

	it('a failing cancel also ends the drag', async () => {
		const animator: Animator = {
			drop: noop,
			cancel: () => Promise.reject(new Error('return failed'))
		}
		const { manager } = setup({ animator })
		manager.start(start)
		await manager.cancel().catch(() => undefined)
		expect(manager.operation.value).toBeNull()
	})

	it('does not emit drop when the flight failed', async () => {
		const animator: Animator = {
			drop: () => Promise.reject(new Error('flight failed')),
			cancel: noop
		}
		const { manager } = setup({ animator })
		let drops = 0
		manager.events.on('drop', () => {
			drops++
		})
		manager.start(start)
		manager.move({ x: 0, y: 0 }, { x: 110, y: 10 })
		await manager.drop().catch(() => undefined)
		expect(drops).toBe(0)
	})
})

describe('containers during a drag', () => {
	it('a container that appears gets a session and can take the drop', () => {
		const { manager, log } = setup()
		manager.start(start)
		const operation = manager.operation.peek()
		expect(operation?.sessions.has('c')).toBe(false)
		manager.registerContainer(container('c', fakeStrategy(log)))
		expect(operation?.sessions.has('c')).toBe(true)
		manager.moveTo('c', { index: 1 })
		expect(operation?.over.peek()?.containerId).toBe('c')
	})

	it('a container that does not accept the item gets no session', () => {
		const { manager, log } = setup()
		manager.start(start)
		manager.registerContainer(container('c', fakeStrategy(log), false))
		expect(manager.operation.peek()?.sessions.has('c')).toBe(false)
	})

	it('a container that goes away loses its session and the target', () => {
		const { manager, log } = setup()
		const off = manager.registerContainer(container('c', fakeStrategy(log)))
		manager.start(start)
		manager.moveTo('c', { index: 0 })
		off()
		const operation = manager.operation.peek()
		expect(operation?.sessions.has('c')).toBe(false)
		expect(operation?.over.peek()).toBeNull()
		expect(log).toContain('dispose:c')
	})
})

describe('placeAt without container bounds', () => {
	it('selects the fixed place when the container has no bounds', () => {
		const manager = new DragManager()
		const strategy = fakeStrategy([])
		manager.registerContainer(container('a', strategy))
		manager.registerContainer({ ...container('b', strategy), placeAt: () => ({ index: 1 }) })
		manager.registerItem(item('dragged', 'a'))
		const operation = manager.start(start)
		manager.move({ x: 20, y: 220 }, { x: 0, y: 200 })
		expect(operation?.over.peek()).toEqual({ containerId: 'b', place: { index: 1 } })
	})
})

function shrinking() {
	const manager = new DragManager()
	const log: string[] = []
	const base = fakeStrategy(log)
	manager.registerContainer(container('a', base))
	manager.registerContainer(
		container('b', {
			kind: 'fake',
			createSession: (context) => ({
				...base.createSession(context),
				placement: (target) => (target ? { rect: rect(0, 200, 40, 10) } : null)
			})
		})
	)
	manager.registerItem(item('dragged', 'a'))
	return manager
}

describe('collision and a ghost that resizes to its target', () => {
	it('keeps the same target when the pointer does not move', () => {
		const manager = shrinking()
		const operation = manager.start(start)
		const seen: (string | undefined)[] = []
		for (let i = 0; i < 6; i++) {
			manager.move({ x: 20, y: 215 }, { x: 10, y: 190 })
			seen.push(operation?.over.peek()?.containerId)
		}
		expect(new Set(seen).size).toBe(1)
		expect(seen[0]).toBe('b')
	})
})
