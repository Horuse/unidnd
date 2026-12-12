import { describe, expect, it } from 'bun:test'

import { rect } from '../src/geometry'
import { indexOf } from '../src/layout/list'
import { DragManager } from '../src/manager'
import { effect, signal } from '../src/state'
import { container, fakeStrategy, item, type Slot } from './fakes'

describe('navigate', () => {
	it('shows an effect the new session state only together with the new target', () => {
		const settled = signal(0)
		const base = fakeStrategy([])
		const manager = new DragManager()
		manager.registerContainer(
			container('a', {
				kind: 'fake',
				createSession: (context) => ({
					...base.createSession(context),
					navigate: (current: Slot | null): Slot => {
						const next = (current?.index ?? 0) + 1
						settled.value = next
						return { index: next }
					}
				})
			})
		)
		manager.registerItem(item('dragged', 'a'))
		const operation = manager.start({
			itemId: 'dragged',
			pointer: { x: 10, y: 10 },
			rect: rect(0, 0, 40, 40)
		})
		const seen: string[] = []
		const stop = effect(() => {
			seen.push(
				`${settled.value}:${(operation?.over.value ? indexOf(operation.over.value) : null) ?? '-'}`
			)
			return undefined
		})
		seen.length = 0
		manager.navigate('right')
		manager.navigate('right')
		stop()
		expect(seen).toEqual(['1:1', '2:2'])
	})
})
