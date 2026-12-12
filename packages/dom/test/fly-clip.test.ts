import { afterEach, beforeAll, describe, expect, it } from 'bun:test'

import { DragOperation } from '@unidnd/core'

import type { DomContainer } from '../src'
import { flyGhost } from '../src/slots/fly'
import type { Flight, SlotContext } from '../src/visuals'

const boxes = new WeakMap<Element, DOMRect>()

beforeAll(() => {
	Element.prototype.getBoundingClientRect = function (this: Element): DOMRect {
		return boxes.get(this) ?? new DOMRect(0, 0, 0, 0)
	}
})

afterEach(() => {
	document.body.innerHTML = ''
})

async function fly(target: { y: number; height: number }) {
	const element = document.createElement('div')
	boxes.set(element, new DOMRect(0, 0, 200, 100))
	document.body.append(element)
	const operation = new DragOperation({
		item: {
			id: 'x',
			type: undefined,
			data: undefined,
			containerId: 'c',
			disabled: () => false
		},
		originContainerId: 'c',
		sessions: new Map(),
		pointer: { x: 50, y: 50 },
		rect: { x: 0, y: 0, width: 100, height: 50 }
	})
	// eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
	const holder = { ready: () => true, element } as unknown as DomContainer
	// eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
	const context = { operation, containers: new Map([['c', holder]]) } as unknown as SlotContext
	const flight: Flight = {
		kind: 'drop',
		to: () => ({ x: 0, y: target.y, width: 100, height: target.height }),
		timing: { duration: 20, easing: 'linear' },
		containerId: 'c',
		offscreen: { mode: 'auto', limit: '200%' }
	}
	await flyGhost(context, flight).finished
	return operation
}

describe('flyGhost without a scroll container', () => {
	it('does not clip a ghost that only partly leaves the container', async () => {
		const operation = await fly({ y: 80, height: 50 })
		expect(operation.clip.peek()).toBeNull()
		expect(operation.position.peek().y).toBe(80)
	})

	it('clips a ghost that goes fully past the container and stops at its edge', async () => {
		const operation = await fly({ y: 5000, height: 50 })
		expect(operation.clip.peek()).not.toBeNull()
		expect(operation.position.peek().y).toBe(100)
	})
})
