/* eslint-disable @typescript-eslint/no-unsafe-type-assertion */
import { afterEach, beforeAll, describe, expect, it } from 'bun:test'

import type { AnimationConfig } from '../src'
import {
	DEFAULT_ANIMATION_CONFIG,
	DomDnd,
	DomItem,
	fadePlaceholder,
	list,
	overlayLayout,
	resolveAnimationConfig,
	setDebugZones,
	slidePlaceholder
} from '../src'

const rects = new WeakMap<Element, DOMRect>()

Element.prototype.getBoundingClientRect = function (this: Element): DOMRect {
	return rects.get(this) ?? new DOMRect(0, 0, 0, 0)
}

function box(x: number, y: number, width: number, height: number): HTMLElement {
	const el = document.createElement('div')
	rects.set(el, new DOMRect(x, y, width, height))
	return el
}

function wait(ms: number): Promise<void> {
	return new Promise((resolve) => setTimeout(resolve, ms))
}

function addList(dnd: DomDnd, id: string, left: number, count: number) {
	const root = box(left, 0, 100, 400)
	document.body.append(root)
	const container = dnd.addContainer({ id, element: root, strategy: list() })
	const items: DomItem[] = []
	for (let i = 0; i < count; i++) {
		const slot = box(left, i * 60, 100, 50)
		Object.defineProperty(slot, 'offsetHeight', { value: 50 })
		const content = box(left, i * 60, 100, 50)
		slot.append(content)
		root.append(slot)
		const item = new DomItem({ id: `${id}${i}`, element: slot, content, index: i })
		dnd.addItem(container, item)
		items.push(item)
	}
	return items
}

function placeholders(): HTMLElement[] {
	return [...document.querySelectorAll<HTMLElement>('.unidnd-placeholder')]
}

const FAST_ANIMATION: AnimationConfig = {
	drop: { duration: 0, easing: 'linear' },
	slotCollapse: { duration: 30, easing: 'linear' }
}

const FAST = {
	...FAST_ANIMATION,
	visuals: {
		placeholder: fadePlaceholder({
			show: { delay: 40, duration: 10 },
			hide: { delay: 30, duration: 10 }
		})
	}
}

afterEach(() => {
	document.body.innerHTML = ''
})

describe('animation config', () => {
	it('keeps the timing of the previous library', () => {
		expect(DEFAULT_ANIMATION_CONFIG).toEqual({
			ghostLift: { duration: 200, easing: 'ease-out' },
			siblingShift: { duration: 200, easing: 'cubic-bezier(0.25, 0.46, 0.45, 0.94)' },
			ghostResize: { duration: 150, easing: 'ease' },
			drop: { duration: 250, easing: 'cubic-bezier(0.25, 0.46, 0.45, 0.94)' },
			return: { duration: 300, easing: 'cubic-bezier(0.33, 1, 0.68, 1)' },
			slotCollapse: { duration: 250, easing: 'cubic-bezier(0.45, 0, 0.55, 1)' },
			layout: { duration: 300, easing: 'ease' },
			keyboardFlight: { duration: 150, easing: 'cubic-bezier(0.25, 0.46, 0.45, 0.94)' },
			off: false
		})
	})

	it('merges a partial config and a number as duration', () => {
		const resolved = resolveAnimationConfig({ drop: 100 })
		expect(resolved.drop).toEqual({
			duration: 100,
			easing: 'cubic-bezier(0.25, 0.46, 0.45, 0.94)'
		})
		expect(resolved.return).toEqual(DEFAULT_ANIMATION_CONFIG.return)
	})

	it('a number sets the duration of every part and keeps the easing', () => {
		const resolved = resolveAnimationConfig(120)
		expect(resolved.drop).toEqual({ ...DEFAULT_ANIMATION_CONFIG.drop, duration: 120 })
		expect(resolved.ghostLift.duration).toBe(120)
		expect(resolved.off).toBe(false)
	})

	it('turns the animations off when the user asks for less motion', () => {
		// eslint-disable-next-line @typescript-eslint/unbound-method
		const original = window.matchMedia
		window.matchMedia = () => ({ matches: true }) as MediaQueryList
		try {
			const resolved = resolveAnimationConfig({ drop: 300 })
			expect(resolved.off).toBe(true)
			expect(resolved.drop.duration).toBe(0)
		} finally {
			window.matchMedia = original
		}
	})

	it('false turns every animation off', () => {
		const resolved = resolveAnimationConfig(false)
		expect(resolved.off).toBe(true)
		expect(resolved.layout.duration).toBe(0)
		expect(resolved.keyboardFlight.duration).toBe(0)
	})

	it('setAnimation keeps an earlier change and replaces it with a number', () => {
		const dnd = new DomDnd({ plugins: [], animation: { drop: 10 } })
		dnd.setAnimation({ return: 20 })
		expect(dnd.animation.drop.duration).toBe(10)
		expect(dnd.animation.return.duration).toBe(20)
		dnd.setAnimation(false)
		expect(dnd.animation.off).toBe(true)
		dnd.setAnimation({ drop: 5 })
		expect(dnd.animation.off).toBe(false)
		expect(dnd.animation.return.duration).toBe(DEFAULT_ANIMATION_CONFIG.return.duration)
	})
})

describe('sliding preview', () => {
	it('keeps one box that moves to the next target', () => {
		const dnd = new DomDnd({
			plugins: [],
			animation: { drop: 0 },
			visuals: { placeholder: slidePlaceholder() }
		})
		const items = addList(dnd, 'a', 0, 5)
		const first = items[0]
		if (!first) throw new Error('no item')
		dnd.start({
			item: first,
			pointer: { x: 50, y: 25 },
			rect: { x: 0, y: 0, width: 100, height: 50 },
			mode: 'pointer'
		})
		dnd.move({ x: 50, y: 140 }, { x: 0, y: 140 })
		const [element] = placeholders()
		expect(placeholders()).toHaveLength(1)
		const before = element?.style.translate

		dnd.move({ x: 50, y: 200 }, { x: 0, y: 200 })
		expect(placeholders()).toHaveLength(1)
		expect(placeholders()[0]).toBe(element)
		expect(element?.style.translate).not.toBe(before)
		expect(element?.style.opacity).toBe('1')
	})

	it('cuts the part of the box outside a container that clips its content', () => {
		const dnd = new DomDnd({
			plugins: [],
			animation: { drop: 0 },
			visuals: { placeholder: slidePlaceholder() }
		})
		const items = addList(dnd, 'a', 0, 5)
		const first = items[0]
		const root = document.body.firstElementChild
		if (!first || !(root instanceof HTMLElement)) throw new Error('no item')
		rects.set(root, new DOMRect(0, 0, 100, 30))
		root.style.overflowY = 'auto'
		dnd.start({
			item: first,
			pointer: { x: 50, y: 25 },
			rect: { x: 0, y: 0, width: 100, height: 50 },
			mode: 'pointer'
		})
		expect(placeholders()[0]?.style.clipPath).toBe('inset(0px 0px 20px 0px)')
	})

	it('removes the box after the drop', async () => {
		const dnd = new DomDnd({ plugins: [], animation: { drop: 0 } })
		const items = addList(dnd, 'a', 0, 5)
		const first = items[0]
		if (!first) throw new Error('no item')
		dnd.start({
			item: first,
			pointer: { x: 50, y: 25 },
			rect: { x: 0, y: 0, width: 100, height: 50 },
			mode: 'pointer'
		})
		dnd.move({ x: 50, y: 140 }, { x: 0, y: 140 })
		await dnd.manager.drop()
		await wait(20)
		expect(placeholders()).toHaveLength(0)
	})
})

describe('preview', () => {
	it('shows the box of the start place at once, then waits for the delay on each new target', async () => {
		const dnd = new DomDnd({ plugins: [], ...FAST })
		const items = addList(dnd, 'a', 0, 5)
		const first = items[0]
		if (!first) throw new Error('no item')

		dnd.start({
			item: first,
			pointer: { x: 50, y: 25 },
			rect: { x: 0, y: 0, width: 100, height: 50 },
			mode: 'pointer'
		})
		expect(placeholders()).toHaveLength(1)
		expect(placeholders()[0]?.style.opacity).toBe('1')

		await wait(30)
		dnd.move({ x: 50, y: 140 }, { x: 0, y: 140 })
		const boxes = placeholders()
		expect(boxes).toHaveLength(2)
		expect(boxes[0]?.style.opacity).toBe('0')
		expect(boxes[0]?.style.scale).toBe('0.5')
		expect(boxes[1]?.style.opacity).toBe('0')

		await wait(60)
		expect(placeholders()).toHaveLength(1)
		expect(placeholders()[0]?.style.opacity).toBe('1')
		expect(placeholders()[0]?.style.scale).toBe('1')
	})

	it('restarts the delay when the target changes again', async () => {
		const dnd = new DomDnd({ plugins: [], ...FAST })
		const items = addList(dnd, 'a', 0, 5)
		const first = items[0]
		if (!first) throw new Error('no item')
		dnd.start({
			item: first,
			pointer: { x: 50, y: 25 },
			rect: { x: 0, y: 0, width: 100, height: 50 },
			mode: 'pointer'
		})
		dnd.move({ x: 50, y: 140 }, { x: 0, y: 140 })
		await wait(30)

		dnd.move({ x: 50, y: 200 }, { x: 0, y: 200 })
		await wait(25)
		dnd.move({ x: 50, y: 80 }, { x: 0, y: 80 })
		await wait(25)
		const visible = placeholders().filter((b) => b.style.opacity === '1')
		expect(visible).toHaveLength(0)
		await wait(40)
		expect(placeholders().filter((b) => b.style.opacity === '1')).toHaveLength(1)
	})

	it('removes the boxes after the drop', async () => {
		const dnd = new DomDnd({ plugins: [], ...FAST })
		const items = addList(dnd, 'a', 0, 5)
		const first = items[0]
		if (!first) throw new Error('no item')
		dnd.start({
			item: first,
			pointer: { x: 50, y: 25 },
			rect: { x: 0, y: 0, width: 100, height: 50 },
			mode: 'pointer'
		})
		dnd.move({ x: 50, y: 140 }, { x: 0, y: 140 })
		await dnd.manager.drop()
		await wait(20)
		expect(placeholders()).toHaveLength(0)
	})
})

interface Recorded {
	element: Element
	keyframes: Keyframe[]
	timing: { duration: number; easing: string }
	cancelled: boolean
}

/** Replaces `Element.animate`, which the test DOM does not have. */
function recordAnimations(): { list: Recorded[]; restore: () => void } {
	const recorded: Recorded[] = []
	const original = Element.prototype.animate.bind(Element.prototype)
	Element.prototype.animate = function (this: Element, keyframes, options) {
		const timing = options as { duration: number; easing: string }
		const record: Recorded = {
			element: this,
			keyframes: keyframes as Keyframe[],
			timing: { duration: timing.duration, easing: timing.easing },
			cancelled: false
		}
		recorded.push(record)
		return {
			finished: Promise.resolve(),
			cancel() {
				record.cancelled = true
			}
		} as unknown as Animation
	}
	return {
		list: recorded,
		restore: () => {
			Element.prototype.animate = original
		}
	}
}

describe('slot collapse', () => {
	it('describes the gap of the item that leaves', () => {
		const dnd = new DomDnd({ plugins: [], ...FAST })
		const source = addList(dnd, 'a', 0, 4)
		const first = source[0]
		if (!first) throw new Error('no item')
		dnd.start({
			item: first,
			pointer: { x: 50, y: 25 },
			rect: { x: 0, y: 0, width: 100, height: 50 },
			mode: 'pointer'
		})
		expect(dnd.manager.operation.value?.sessions.get('a')?.leave?.()).toEqual({
			item: 'a0',
			axis: 'y',
			size: 50,
			gap: 10,
			step: 60,
			follow: ['a1', 'a2', 'a3']
		})
	})

	it('closes the slot at once and only the padding of the container animates', async () => {
		const animations = recordAnimations()
		const dnd = new DomDnd({
			plugins: [],
			...FAST,
			animation: { ...FAST_ANIMATION, slotCollapse: { duration: 250, easing: 'ease' } }
		})
		const source = addList(dnd, 'a', 0, 4)
		addList(dnd, 'b', 200, 2)
		const first = source[0]
		const next = source[1]
		if (!first || !next) throw new Error('no item')

		dnd.start({
			item: first,
			pointer: { x: 50, y: 25 },
			rect: { x: 0, y: 0, width: 100, height: 50 },
			mode: 'pointer'
		})
		dnd.move({ x: 250, y: 70 }, { x: 200, y: 70 })
		const operation = dnd.manager.operation.value
		expect(operation?.over.value?.containerId).toBe('b')

		const leave = operation?.sessions.get('a')?.leave?.()
		if (!operation || !leave) throw new Error('no leave')
		await dnd.manager.animator?.leave?.(operation, leave)

		expect(first.element.style.height).toBe('0px')
		expect(first.element.style.marginBottom).toBe('-10px')
		expect(first.element.style.overflow).toBe('hidden')
		expect(first.element.style.flexShrink).toBe('0')

		const follower = animations.list.find((r) => r.element === next.content)
		expect(follower?.keyframes).toEqual([{ transform: 'none' }, { transform: 'none' }])
		expect(animations.list).toHaveLength(4)
		const room = animations.list.find(
			(r) => r.element !== next.content && r.keyframes[0]?.paddingBottom
		)
		expect(room?.keyframes).toEqual([{ paddingBottom: '60px' }, { paddingBottom: '0px' }])
		expect(room?.timing).toEqual({ duration: 250, easing: 'ease' })
		animations.restore()
	})

	it('cancels the motion and restores the slot when the drag ends', async () => {
		const animations = recordAnimations()
		const dnd = new DomDnd({ plugins: [], ...FAST })
		const source = addList(dnd, 'a', 0, 3)
		addList(dnd, 'b', 200, 2)
		const first = source[0]
		if (!first) throw new Error('no item')
		dnd.start({
			item: first,
			pointer: { x: 50, y: 25 },
			rect: { x: 0, y: 0, width: 100, height: 50 },
			mode: 'pointer'
		})
		dnd.move({ x: 250, y: 70 }, { x: 200, y: 70 })
		await dnd.manager.drop()
		await wait(30)

		expect(animations.list.every((r) => r.cancelled)).toBe(true)
		expect(first.element.style.overflow).toBe('')
		animations.restore()
	})

	it('can be replaced', async () => {
		const calls: string[] = []
		const dnd = new DomDnd({
			plugins: [],
			...FAST,
			visuals: {
				collapse: (_context, leave) => {
					calls.push(leave.item)
					return { finished: Promise.resolve(), cancel: () => undefined }
				}
			}
		})
		const source = addList(dnd, 'a', 0, 3)
		addList(dnd, 'b', 200, 2)
		const first = source[0]
		if (!first) throw new Error('no item')
		dnd.start({
			item: first,
			pointer: { x: 50, y: 25 },
			rect: { x: 0, y: 0, width: 100, height: 50 },
			mode: 'pointer'
		})
		dnd.move({ x: 250, y: 70 }, { x: 200, y: 70 })
		await dnd.manager.drop()
		expect(calls).toEqual(['a0'])
		expect(first.element.style.overflow).toBe('')
	})
})

describe('keyboard', () => {
	it('moves to the next list with the cross-axis keys', () => {
		const dnd = new DomDnd({ plugins: [], ...FAST })
		const left = addList(dnd, 'a', 0, 3)
		addList(dnd, 'b', 200, 3)
		const first = left[1]
		if (!first) throw new Error('no item')
		dnd.start({
			item: first,
			pointer: { x: 50, y: 85 },
			rect: { x: 0, y: 60, width: 100, height: 50 },
			mode: 'keyboard'
		})

		dnd.navigate('right')
		expect(dnd.manager.operation.value?.over.value?.containerId).toBe('b')
		dnd.navigate('left')
		expect(dnd.manager.operation.value?.over.value?.containerId).toBe('a')
	})

	it('stays in the list at its end with the main-axis keys', () => {
		const dnd = new DomDnd({ plugins: [], ...FAST })
		const left = addList(dnd, 'a', 0, 2)
		addList(dnd, 'b', 200, 2)
		const last = left[1]
		if (!last) throw new Error('no item')
		dnd.start({
			item: last,
			pointer: { x: 50, y: 85 },
			rect: { x: 0, y: 60, width: 100, height: 50 },
			mode: 'keyboard'
		})
		dnd.navigate('down')
		dnd.navigate('down')
		expect(dnd.manager.operation.value?.over.value).toEqual({
			containerId: 'a',
			place: { index: 1 }
		})
	})
})

describe('animateLayout', () => {
	beforeAll(() => {
		globalThis.requestAnimationFrame = (callback) => {
			setTimeout(() => {
				callback(performance.now())
			}, 15)
			return 0
		}
	})

	it('moves items from the old place to the new one and clears the styles', async () => {
		const dnd = new DomDnd({ plugins: [], ...FAST })
		const items = addList(dnd, 'a', 0, 2)
		const second = items[1]
		if (!second) throw new Error('no item')

		const run = dnd.animateLayout(
			() => {
				rects.set(second.content, new DOMRect(0, 200, 100, 50))
			},
			{ duration: 20, easing: 'linear' }
		)
		await wait(0)
		expect(second.content.style.transform).toBe('translate(0px, -140px)')
		expect(second.content.style.transition).toBe('none')

		await wait(40)
		expect(second.content.style.transform).toBe('')
		expect(second.content.style.transition).toContain('transform 20ms linear')

		await run
		expect(second.content.style.transition).toBe('')
	})

	it('moves copies on the body with overlayLayout and restores the items', async () => {
		const dnd = new DomDnd({
			plugins: [],
			...FAST,
			visuals: { layout: overlayLayout }
		})
		const items = addList(dnd, 'a', 0, 2)
		const second = items[1]
		if (!second) throw new Error('no item')

		const run = dnd.animateLayout(
			() => {
				rects.set(second.content, new DOMRect(0, 200, 100, 50))
			},
			{ duration: 20, easing: 'linear' }
		)
		await wait(0)
		const copy = document.body.querySelector<HTMLElement>(':scope > div[aria-hidden] > *')
		expect(copy).not.toBeNull()
		expect(copy?.style.transform).toBe('translate(0px, -140px)')
		expect(second.content.style.visibility).toBe('hidden')

		await run
		expect(document.body.querySelector(':scope > div[aria-hidden] > *')).toBeNull()
		expect(second.content.style.visibility).toBe('')
	})

	it('rejects a second call while one runs', async () => {
		const dnd = new DomDnd({ plugins: [], ...FAST })
		const items = addList(dnd, 'a', 0, 1)
		const only = items[0]
		if (!only) throw new Error('no item')
		const first = dnd.animateLayout(
			() => {
				rects.set(only.content, new DOMRect(0, 100, 100, 50))
			},
			{ duration: 10 }
		)
		await wait(0)
		const second = dnd.animateLayout(() => {
			/* No change. */
		})
		const failure = await second.then(
			() => null,
			(error: unknown) => error
		)
		expect(failure).toBeInstanceOf(Error)
		expect(String(failure)).toContain('Another layout animation runs')
		await first
	})
})

describe('animateItem', () => {
	it('flies an item to a place and leaves no drag behind', async () => {
		const dnd = new DomDnd({ plugins: [], ...FAST })
		const items = addList(dnd, 'a', 0, 3)
		const events: string[] = []
		dnd.manager.events.on('drop', () => events.push('drop'))
		await dnd.animateItem('a0', { to: { containerId: 'a', place: { index: 2 } } })
		expect(dnd.isDragging()).toBe(false)
		expect(events).toEqual([])
		expect(placeholders()).toHaveLength(0)
		expect(items[0]?.content.style.opacity).toBe('')
	})

	it('runs the drop event when asked', async () => {
		const dnd = new DomDnd({ plugins: [], ...FAST })
		addList(dnd, 'a', 0, 3)
		const events: string[] = []
		dnd.manager.events.on('drop', () => events.push('drop'))
		await dnd.animateItem('a0', {
			to: { containerId: 'a', place: { index: 1 } },
			emitEvents: true
		})
		expect(events).toEqual(['drop'])
	})
})

describe('animateLayout during a drop', () => {
	it('keeps the layout animation when the drop handler starts it', async () => {
		const dnd = new DomDnd({ plugins: [], ...FAST })
		const items = addList(dnd, 'a', 0, 3)
		const first = items[0]
		const other = items[2]
		if (!first || !other) throw new Error('no item')
		dnd.manager.events.on('drop', () => {
			void dnd.animateLayout(
				() => {
					rects.set(other.content, new DOMRect(0, 300, 100, 50))
				},
				{ duration: 20, easing: 'linear' }
			)
		})

		dnd.start({
			item: first,
			pointer: { x: 50, y: 25 },
			rect: { x: 0, y: 0, width: 100, height: 50 },
			mode: 'pointer'
		})
		dnd.move({ x: 50, y: 80 }, { x: 0, y: 80 })
		await dnd.manager.drop()
		await wait(5)

		expect(other.content.style.transform).toBe('translate(0px, -180px)')
		await wait(120)
		expect(other.content.style.transform).toBe('')
	})
})

describe('animateItem without events', () => {
	it('does not run any drag event', async () => {
		const dnd = new DomDnd({ plugins: [], ...FAST })
		addList(dnd, 'a', 0, 3)
		const events: string[] = []
		for (const name of ['dragstart', 'dragover', 'beforedrop', 'drop', 'dragend'] as const) {
			dnd.manager.events.on(name, () => events.push(name))
		}
		await dnd.animateItem('a0', { to: { containerId: 'a', place: { index: 2 } } })
		expect(events).toEqual([])
	})
})

describe('nested draggables', () => {
	it('lets only the inner item take the press', () => {
		const dnd = new DomDnd({ plugins: [], ...FAST })
		const root = box(0, 0, 200, 200)
		document.body.append(root)
		const container = dnd.addContainer({ id: 'a', element: root, strategy: list() })

		const outerSlot = box(0, 0, 200, 200)
		const outer = box(0, 0, 200, 200)
		const innerSlot = box(10, 10, 100, 50)
		const inner = box(10, 10, 100, 50)
		innerSlot.append(inner)
		outer.append(innerSlot)
		outerSlot.append(outer)
		root.append(outerSlot)
		dnd.addItem(
			container,
			new DomItem({ id: 'outer', element: outerSlot, content: outer, index: 0 })
		)
		dnd.addItem(
			container,
			new DomItem({ id: 'inner', element: innerSlot, content: inner, index: 1 })
		)

		inner.dispatchEvent(
			new PointerEvent('pointerdown', {
				bubbles: true,
				clientX: 50,
				clientY: 30,
				button: 0,
				pointerType: 'mouse'
			})
		)
		window.dispatchEvent(
			new PointerEvent('pointermove', { clientX: 70, clientY: 50, pointerType: 'mouse' })
		)

		expect(dnd.manager.operation.value?.item.id).toBe('inner')
	})
})

describe('visual slots', () => {
	it('lets a user replace the fly slot for a drop and a cancel', async () => {
		const kinds: string[] = []
		const dnd = new DomDnd({
			plugins: [],
			...FAST,
			visuals: {
				fly: ({ operation }, flight) => {
					kinds.push(flight.kind)
					operation.position.value = { x: flight.to().x, y: flight.to().y }
					return { finished: Promise.resolve(), cancel: () => undefined }
				}
			}
		})
		const items = addList(dnd, 'a', 0, 3)
		const first = items[0]
		if (!first) throw new Error('no item')
		dnd.start({
			item: first,
			pointer: { x: 50, y: 25 },
			rect: { x: 0, y: 0, width: 100, height: 50 },
			mode: 'pointer'
		})
		dnd.move({ x: 50, y: 130 }, { x: 0, y: 120 })
		await dnd.manager.drop()
		dnd.start({
			item: first,
			pointer: { x: 50, y: 25 },
			rect: { x: 0, y: 0, width: 100, height: 50 },
			mode: 'pointer'
		})
		await dnd.manager.cancel()
		expect(kinds).toEqual(['drop', 'cancel'])
	})

	it('lets a user replace the layout slot', async () => {
		let requested = 0
		const dnd = new DomDnd({
			plugins: [],
			visuals: {
				layout: async (request) => {
					requested = request.items.length
					await request.apply()
				}
			}
		})
		addList(dnd, 'a', 0, 3)
		let applied = false
		await dnd.animateLayout(() => {
			applied = true
		})
		expect(requested).toBe(3)
		expect(applied).toBe(true)
	})

	it('draws nothing for a slot that is off', () => {
		const dnd = new DomDnd({
			plugins: [],
			...FAST,
			visuals: { ghost: false, placeholder: false, source: false }
		})
		const items = addList(dnd, 'a', 0, 3)
		const first = items[0]
		if (!first) throw new Error('no item')
		dnd.start({
			item: first,
			pointer: { x: 50, y: 25 },
			rect: { x: 0, y: 0, width: 100, height: 50 },
			mode: 'pointer'
		})
		dnd.move({ x: 50, y: 130 }, { x: 0, y: 120 })
		expect(document.querySelector('.unidnd-ghost')).toBeNull()
		expect(placeholders()).toHaveLength(0)
		expect(first.content.style.opacity).toBe('')
	})
})

function zoneBoxes(containerId: string): HTMLElement[] {
	return [...document.querySelectorAll<HTMLElement>('.unidnd-debug-zone')].filter((zone) =>
		zone.title.startsWith(containerId)
	)
}

describe('debug zones', () => {
	it('draws the zones while a drag runs and removes them after the drop', async () => {
		const dnd = new DomDnd({ plugins: [], animation: { drop: 0 } })
		const items = addList(dnd, 'dbg-a', 0, 4)
		const first = items[0]
		if (!first) throw new Error('no item')
		setDebugZones(true)
		dnd.start({
			item: first,
			pointer: { x: 50, y: 25 },
			rect: { x: 0, y: 0, width: 100, height: 50 },
			mode: 'pointer'
		})
		dnd.move({ x: 50, y: 140 }, { x: 0, y: 140 })
		await wait(40)
		expect(zoneBoxes('dbg-a').length).toBeGreaterThan(0)

		setDebugZones(false)
		expect(zoneBoxes('dbg-a')).toHaveLength(0)
		setDebugZones(true)
		await dnd.manager.drop()
		await wait(20)
		expect(zoneBoxes('dbg-a')).toHaveLength(0)
		setDebugZones(false)
	})

	it('draws nothing while the flag is off', async () => {
		const dnd = new DomDnd({ plugins: [] })
		const items = addList(dnd, 'dbg-b', 0, 4)
		const first = items[0]
		if (!first) throw new Error('no item')
		dnd.start({
			item: first,
			pointer: { x: 50, y: 25 },
			rect: { x: 0, y: 0, width: 100, height: 50 },
			mode: 'pointer'
		})
		await wait(40)
		expect(zoneBoxes('dbg-b')).toHaveLength(0)
	})
})

describe('placeholder shape', () => {
	for (const mode of ['fade', 'slide'] as const) {
		it(`takes the corner radius of the dragged block in ${mode} mode`, () => {
			const dnd = new DomDnd({
				plugins: [],
				animation: { drop: 0 },
				visuals: { placeholder: mode === 'slide' ? slidePlaceholder() : fadePlaceholder() }
			})
			const items = addList(dnd, 'a', 0, 5)
			const first = items[0]
			if (!first) throw new Error('no item')
			const inner = document.createElement('div')
			inner.style.borderRadius = '20px'
			first.content.append(inner)
			dnd.start({
				item: first,
				pointer: { x: 50, y: 25 },
				rect: { x: 0, y: 0, width: 100, height: 50 },
				mode: 'pointer'
			})
			dnd.move({ x: 50, y: 140 }, { x: 0, y: 140 })
			const [placeholder] = placeholders()
			expect(placeholder?.style.getPropertyValue('--unidnd-radius')).toBe('20px')
		})
	}
})
