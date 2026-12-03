/* eslint-disable @typescript-eslint/no-unsafe-type-assertion, unicorn/consistent-function-scoping */
import { afterEach, describe, expect, it } from 'bun:test'

import type { Rect, Size, StrategySession, Vector } from '@unidnd/core'
import { DragOperation } from '@unidnd/core'

import { DEFAULT_ANIMATION_CONFIG } from '../src/animation/config'
import { type PreviewTiming, showPreview } from '../src/animation/preview'
import { DomContainer, DomItem } from '../src/entities'
import { moveSiblings } from '../src/slots/displace'
import { growContainers } from '../src/slots/grow'
import { lockPage } from '../src/slots/page'
import { hideSource } from '../src/slots/source'
import { list } from '../src/strategies/list'
import type { SlotContext } from '../src/visuals'

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

interface Target {
	i: number
}

function session(
	parts: {
		placement?: (t: Target | null) => { rect: Rect } | null
		growth?: (t: Target | null) => Size | null
		displacement?: (t: Target | null) => ReadonlyMap<string, Vector>
	} = {}
): StrategySession {
	return {
		origin: () => null,
		zones: () => [],
		equals: (a, b) => JSON.stringify(a) === JSON.stringify(b),
		placement: (t) => parts.placement?.(t as Target | null) ?? null,
		displacement: (t) => parts.displacement?.(t as Target | null) ?? new Map(),
		growth: (t) => parts.growth?.(t as Target | null) ?? null,
		navigate: () => null,
		result: (t) => t,
		dispose: () => undefined
	}
}

function operation(sessions: Record<string, StrategySession> = {}) {
	return new DragOperation({
		item: { id: 'dragged', type: undefined, data: undefined },
		originContainerId: 'a',
		sessions: new Map(Object.entries(sessions)),
		pointer: { x: 0, y: 0 },
		rect: { x: 0, y: 0, width: 100, height: 50 }
	})
}

const rectAt = (x: number, y: number, width = 100, height = 50): Rect => ({ x, y, width, height })
const boxes = () => [...document.querySelectorAll<HTMLElement>('.unidnd-placeholder')]

afterEach(() => {
	document.body.innerHTML = ''
	document.head.innerHTML = ''
})

describe('showPreview', () => {
	const fast = (): PreviewTiming => ({
		mode: 'fade',
		slide: { duration: 180, easing: 'ease' },
		show: { delay: 30, duration: 10, easing: 'ease' },
		hide: { delay: 30, duration: 10, easing: 'ease' }
	})

	function previewOf(ids: Record<number, Rect>) {
		const op = operation({
			a: session({
				placement: (t) => {
					const rect = t ? ids[t.i] : undefined
					return rect ? { rect } : null
				}
			})
		})
		return { op, stop: showPreview(op, fast) }
	}

	it('draws nothing while the item is over nothing', () => {
		const { stop } = previewOf({ 0: rectAt(0, 0) })
		expect(boxes()).toHaveLength(0)
		stop()
	})

	it('draws a fixed box at the placement, moved with translate', () => {
		const { op, stop } = previewOf({ 0: rectAt(10, 20, 100, 50) })
		op.over.value = { containerId: 'a', target: { i: 0 } }
		const [box] = boxes()
		expect(box?.style.translate).toBe('10px 20px')
		expect([box?.style.width, box?.style.height]).toEqual(['100px', '50px'])
		expect(box?.style.position).toBe('fixed')
		expect(box?.style.pointerEvents).toBe('none')
		expect(box?.getAttribute('aria-hidden')).toBe('true')
		expect(box?.style.transform).toBe('')
		stop()
	})

	it('the first box shows at once, with no delay', () => {
		const { op, stop } = previewOf({ 0: rectAt(0, 0) })
		op.over.value = { containerId: 'a', target: { i: 0 } }
		expect(boxes()[0]?.style.opacity).toBe('1')
		stop()
	})

	it('a box for a new target waits for the show delay and then appears', async () => {
		const { op, stop } = previewOf({ 0: rectAt(0, 0), 1: rectAt(0, 100) })
		op.over.value = { containerId: 'a', target: { i: 0 } }
		await wait(30)
		op.over.value = { containerId: 'a', target: { i: 1 } }
		const second = boxes().at(-1)
		expect(second?.style.opacity).toBe('0')
		await wait(60)
		expect(second?.style.opacity).toBe('1')
		stop()
	})

	it('the old box fades out and is removed after the hide delay', async () => {
		const { op, stop } = previewOf({ 0: rectAt(0, 0), 1: rectAt(0, 100) })
		op.over.value = { containerId: 'a', target: { i: 0 } }
		await wait(30)
		op.over.value = { containerId: 'a', target: { i: 1 } }
		const first = boxes()[0]
		expect(first?.style.opacity).toBe('0')
		expect(document.body.contains(first ?? null)).toBe(true)
		await wait(80)
		expect(document.body.contains(first ?? null)).toBe(false)
		stop()
	})

	it('a target that comes and goes before the delay never shows', async () => {
		const { op, stop } = previewOf({ 0: rectAt(0, 0), 1: rectAt(0, 100) })
		op.over.value = { containerId: 'a', target: { i: 0 } }
		await wait(30)
		op.over.value = { containerId: 'a', target: { i: 1 } }
		const flicker = boxes().at(-1)
		op.over.value = { containerId: 'a', target: { i: 0 } }
		await wait(80)
		expect(flicker?.style.opacity).toBe('0')
		stop()
	})

	it('moves the same box when only the rect of the same target changes', () => {
		const rects: Record<number, Rect> = { 0: rectAt(0, 0) }
		const op = operation({
			a: session({
				placement: (t) => {
					const rect = t ? rects[t.i] : undefined
					return rect ? { rect } : null
				}
			})
		})
		const stop = showPreview(op, fast)
		op.over.value = { containerId: 'a', target: { i: 0 } }
		const box = boxes()[0]
		rects[0] = rectAt(5, 70, 80, 30)
		op.layout.value++
		expect(boxes()).toHaveLength(1)
		expect(box?.style.translate).toBe('5px 70px')
		expect(box?.style.height).toBe('30px')
		stop()
	})

	it('draws nothing when the container has no placement for the target', () => {
		const { op, stop } = previewOf({})
		op.over.value = { containerId: 'a', target: { i: 5 } }
		expect(boxes()).toHaveLength(0)
		stop()
	})

	it('the cleanup removes every box at once, also the ones that fade', async () => {
		const { op, stop } = previewOf({ 0: rectAt(0, 0), 1: rectAt(0, 100) })
		op.over.value = { containerId: 'a', target: { i: 0 } }
		op.over.value = { containerId: 'a', target: { i: 1 } }
		stop()
		expect(boxes()).toHaveLength(0)
		await wait(80)
		expect(boxes()).toHaveLength(0)
	})

	it('draws nothing more after the cleanup', () => {
		const { op, stop } = previewOf({ 0: rectAt(0, 0) })
		stop()
		op.over.value = { containerId: 'a', target: { i: 0 } }
		expect(boxes()).toHaveLength(0)
	})
})

describe('growContainers', () => {
	function setup(growth: (t: Target | null) => Size | null, padding = '10px') {
		const element = document.createElement('div')
		element.style.paddingBottom = padding
		element.style.paddingRight = padding
		document.body.append(element)
		const container = new DomContainer({ id: 'a', element, strategy: list() })
		const op = operation({ a: session({ growth }) })
		const context: SlotContext = {
			operation: op,
			dragged: undefined,
			containers: new Map([['a', container]]),
			config: () => DEFAULT_ANIMATION_CONFIG
		}
		return { element, op, stop: growContainers(context) }
	}

	it('adds the growth to the padding while the item is over a target', () => {
		const { element, op, stop } = setup((t) => (t ? { width: 30, height: 80 } : null))
		op.over.value = { containerId: 'a', target: { i: 1 } }
		expect(element.style.paddingBottom).toBe('90px')
		expect(element.style.paddingRight).toBe('40px')
		stop()
	})

	it('does not grow without a target', () => {
		const { element, stop } = setup((t) => (t ? { width: 30, height: 80 } : null))
		expect(element.style.paddingBottom).toBe('10px')
		stop()
	})

	it('does not add up when the target changes many times', () => {
		const { element, op, stop } = setup((t) => (t ? { width: 0, height: 20 + t.i } : null))
		for (let i = 0; i < 12; i++) op.over.value = { containerId: 'a', target: { i } }
		expect(element.style.paddingBottom).toBe(`${String(10 + 20 + 11)}px`)
		stop()
	})

	it('goes back to the base when the target goes away', () => {
		const { element, op, stop } = setup((t) => (t ? { width: 0, height: 50 } : null))
		op.over.value = { containerId: 'a', target: { i: 0 } }
		op.over.value = null
		expect(element.style.paddingBottom).toBe('10px')
		stop()
	})

	it('puts back the inline padding of the page at the end', () => {
		const { element, op, stop } = setup((t) => (t ? { width: 0, height: 50 } : null))
		op.over.value = { containerId: 'a', target: { i: 0 } }
		stop()
		expect(element.style.paddingBottom).toBe('10px')
		expect(element.style.paddingRight).toBe('10px')
	})

	it('removes the inline padding that did not exist before', () => {
		const element = document.createElement('div')
		document.body.append(element)
		const container = new DomContainer({ id: 'a', element, strategy: list() })
		const op = operation({ a: session({ growth: () => ({ width: 0, height: 30 }) }) })
		const stop = growContainers({
			operation: op,
			dragged: undefined,
			containers: new Map([['a', container]]),
			config: () => DEFAULT_ANIMATION_CONFIG
		})
		op.over.value = { containerId: 'a', target: { i: 0 } }
		expect(element.style.paddingBottom).toBe('30px')
		stop()
		expect(element.style.paddingBottom).toBe('')
	})

	it('grows again after the layout counter changes', () => {
		let height = 10
		const { element, op, stop } = setup((t) => (t ? { width: 0, height } : null))
		op.over.value = { containerId: 'a', target: { i: 0 } }
		height = 60
		op.layout.value++
		expect(element.style.paddingBottom).toBe('70px')
		stop()
	})
})

describe('moveSiblings', () => {
	function setup(displacement: (t: Target | null) => ReadonlyMap<string, Vector>) {
		const element = document.createElement('div')
		document.body.append(element)
		const container = new DomContainer({ id: 'a', element, strategy: list() })
		const items = ['dragged', 'one', 'two'].map((id, index) => {
			const slot = document.createElement('div')
			const content = document.createElement('div')
			slot.append(content)
			element.append(slot)
			const item = new DomItem({ id, element: slot, content, index })
			container.addItem(item)
			return item
		})
		const op = operation({ a: session({ displacement }) })
		const stop = moveSiblings({
			operation: op,
			dragged: items[0],
			containers: new Map([['a', container]]),
			config: () => DEFAULT_ANIMATION_CONFIG
		})
		return { items, op, stop }
	}

	it('moves each item by its offset, with the sibling transition', () => {
		const { items, op, stop } = setup(() => new Map([['one', { x: 0, y: 60 }]]))
		op.over.value = { containerId: 'a', target: { i: 0 } }
		expect(items[1]?.content.style.transform).toBe('translate3d(0px, 60px, 0)')
		expect(items[1]?.content.style.transition).toContain('transform 200ms')
		stop()
	})

	it('an item without an offset has no transform', () => {
		const { items, op, stop } = setup(() => new Map([['one', { x: 0, y: 60 }]]))
		op.over.value = { containerId: 'a', target: { i: 0 } }
		expect(items[2]?.content.style.transform).toBe('')
		stop()
	})

	it('never touches the dragged item', () => {
		const { items, op, stop } = setup(() => new Map([['dragged', { x: 0, y: 99 }]]))
		op.over.value = { containerId: 'a', target: { i: 0 } }
		expect(items[0]?.content.style.transform).toBe('')
		expect(items[0]?.content.style.transition).toBe('')
		stop()
	})

	it('removes the offset again when the target goes away', () => {
		const { items, op, stop } = setup((t) =>
			t ? new Map([['one', { x: 0, y: 60 }]]) : new Map()
		)
		op.over.value = { containerId: 'a', target: { i: 0 } }
		op.over.value = null
		expect(items[1]?.content.style.transform).toBe('')
		stop()
	})

	it('keeps the transition during the whole drag, so a drop is smooth too', () => {
		const { items, op, stop } = setup(() => new Map([['one', { x: 0, y: 60 }]]))
		op.over.value = { containerId: 'a', target: { i: 0 } }
		op.status.value = 'dropping'
		op.over.value = null
		expect(items[1]?.content.style.transition).toContain('transform')
		stop()
	})

	it('puts back the inline styles at the end, without a transition', () => {
		const { items, op, stop } = setup(() => new Map([['one', { x: 0, y: 60 }]]))
		op.over.value = { containerId: 'a', target: { i: 0 } }
		stop()
		expect(items[1]?.content.style.transform).toBe('')
		expect(items[1]?.content.style.transition).toBe('none')
	})

	it('moves along x for a horizontal offset', () => {
		const { items, op, stop } = setup(() => new Map([['one', { x: 80, y: 0 }]]))
		op.over.value = { containerId: 'a', target: { i: 0 } }
		expect(items[1]?.content.style.transform).toBe('translate3d(80px, 0px, 0)')
		stop()
	})
})

describe('hideSource and lockPage', () => {
	it('hideSource makes the source invisible and brings it back', () => {
		const content = document.createElement('div')
		content.style.opacity = '0.7'
		const item = new DomItem({ id: 'a', element: content, content })
		const stop = hideSource({
			operation: operation(),
			dragged: item,
			containers: new Map(),
			config: () => DEFAULT_ANIMATION_CONFIG
		})
		expect(content.style.opacity).toBe('0')
		stop()
		expect(content.style.opacity).toBe('0.7')
	})

	it('hideSource does nothing for a source that is not in a container', () => {
		const stop = hideSource({
			operation: operation(),
			dragged: undefined,
			containers: new Map(),
			config: () => DEFAULT_ANIMATION_CONFIG
		})
		expect(() => {
			stop()
		}).not.toThrow()
	})

	it('lockPage adds a grabbing cursor rule and no text selection, then removes it', () => {
		const stop = lockPage({
			operation: operation(),
			dragged: undefined,
			containers: new Map(),
			config: () => DEFAULT_ANIMATION_CONFIG
		})
		const css = document.head.querySelector('style')?.textContent ?? ''
		expect(css).toContain('cursor: grabbing')
		expect(css).toContain('user-select: none')
		stop()
		expect(document.head.querySelector('style')).toBeNull()
	})

	it('lockPage clears a text selection that exists', () => {
		const text = document.createElement('p')
		text.textContent = 'some text'
		document.body.append(text)
		const range = document.createRange()
		range.selectNodeContents(text)
		document.getSelection()?.addRange(range)
		expect(document.getSelection()?.toString()).toBe('some text')
		lockPage({
			operation: operation(),
			dragged: undefined,
			containers: new Map(),
			config: () => DEFAULT_ANIMATION_CONFIG
		})()
		expect(document.getSelection()?.toString()).toBe('')
	})
})
