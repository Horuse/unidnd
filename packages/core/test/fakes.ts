import type { CollisionAlgorithm, Zone } from '../src/collision'
import type { Vector } from '../src/geometry'
import { rect } from '../src/geometry'
import { DragManager } from '../src/manager'
import type { Animator } from '../src/manager'
import type { Strategy, StrategySession } from '../src/strategy'
import type { Container, Item } from '../src/types'

export interface Slot {
	index: number
}

declare module '../src/strategy' {
	interface StrategyTypes {
		fake: { target: Slot; result: number }
	}
}

/** Two cells side by side. Index 0 is at x 0..100, index 1 at x 100..200. */
export function fakeStrategy(log: string[], origin: number | null = null): Strategy<Slot, number> {
	return {
		kind: 'fake',
		createSession(context): StrategySession<Slot, number> {
			const offsetY = context.container.id === 'b' ? 200 : 0
			const zones: Zone<Slot>[] = [0, 1].map((index) => ({
				containerId: context.container.id,
				target: { index },
				rect: rect(index * 100, offsetY, 100, 100)
			}))
			return {
				origin: () => (context.isOrigin ? { index: origin ?? 0 } : null),
				zones: () => zones,
				equals: (a, b) => a.index === b.index,
				placement: (t) => (t ? { rect: rect(t.index * 100, offsetY, 50, 50) } : null),
				displacement: (t) =>
					new Map<string, Vector>(t?.index === 0 ? [['other', { x: 100, y: 0 }]] : []),
				growth: () => null,
				navigate: (current, dir) => {
					const next = (current?.index ?? origin ?? 0) + (dir === 'right' ? 1 : -1)
					return next < 0 || next > 1 ? null : { index: next }
				},
				result: (t) => t.index,
				dispose: () => {
					log.push(`dispose:${context.container.id}`)
				}
			}
		}
	}
}

export function container(
	id: string,
	strategy: Strategy,
	accepts = true,
	data?: Container['data']
): Container {
	return {
		id,
		data,
		strategy: () => strategy,
		disabled: () => false,
		accepts: () => accepts,
		collision: () => undefined,
		bounds: () => null
	}
}

export function item(id: string, containerId: string): Item {
	return {
		id,
		type: undefined,
		data: undefined,
		containerId: () => containerId,
		disabled: () => false
	}
}

export function setup(
	options: {
		acceptsB?: boolean
		data?: Record<string, Container['data']>
		animator?: Animator
		onError?: (error: unknown) => void
		containersAt?: (point: { x: number; y: number }) => string[]
		collision?: CollisionAlgorithm
	} = {}
) {
	const log: string[] = []
	const manager = new DragManager({
		animator: options.animator,
		onError: options.onError,
		containersAt: options.containersAt,
		collision: options.collision
	})
	const strategy = fakeStrategy(log)
	manager.registerContainer(container('a', strategy, true, options.data?.a))
	manager.registerContainer(container('b', strategy, options.acceptsB ?? true, options.data?.b))
	manager.registerItem(item('dragged', 'a'))
	return { manager, log }
}
