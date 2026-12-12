import { afterEach, describe, expect, it } from 'bun:test'

import type { IndexPlace, Rect, StrategySession } from '@unidnd/core'

import { DomContainer, DomItem } from '../src/entities'
import type { ListOptions } from '../src/strategies/list'
import { list } from '../src/strategies/list'

interface Built {
	container: DomContainer
	items: DomItem[]
	session: (
		draggedId: string | null,
		options?: { isOrigin?: boolean }
	) => StrategySession<IndexPlace>
}

function rectOf(element: HTMLElement, rect: Rect, scroller?: HTMLElement) {
	element.getBoundingClientRect = () =>
		new DOMRect(
			rect.x - (scroller?.scrollLeft ?? 0),
			rect.y - (scroller?.scrollTop ?? 0),
			rect.width,
			rect.height
		)
	Object.defineProperty(element, 'offsetWidth', { value: rect.width })
	Object.defineProperty(element, 'offsetHeight', { value: rect.height })
}

/** Items of 100 x 50 with a gap of 10, in a column or a row, inside a container at 0,0. */
function build(
	options: {
		count?: number
		horizontal?: boolean
		containerRect?: Rect
		scrollTop?: number
		list?: ListOptions
		gap?: number
	} = {}
): Built {
	const { count = 4, horizontal = false, gap = 10 } = options
	const element = document.createElement('div')
	rectOf(
		element,
		options.containerRect ?? rectAt(0, 0, horizontal ? 600 : 100, horizontal ? 50 : 400)
	)
	element.scrollTop = options.scrollTop ?? 0
	document.body.append(element)
	const strategy = list({ direction: horizontal ? 'horizontal' : 'vertical', ...options.list })
	const container = new DomContainer({ id: 'a', element, strategy })
	const items: DomItem[] = []
	for (let i = 0; i < count; i++) {
		const slot = document.createElement('div')
		const content = document.createElement('div')
		slot.append(content)
		const box = horizontal
			? rectAt(i * (100 + gap), 0, 100, 50)
			: rectAt(0, i * (50 + gap), 100, 50)
		rectOf(slot, box, element)
		rectOf(content, box, element)
		element.append(slot)
		const item = new DomItem({ id: `i${String(i)}`, element: slot, content, index: i })
		container.addItem(item)
		items.push(item)
	}
	return {
		container,
		items,
		session: (draggedId, sessionOptions = {}) => {
			const dragged = items.find((i) => i.id === draggedId)
			const rect = dragged ? rectAt(0, 0, 100, 50) : rectAt(500, 500, 100, 50)
			return strategy.createSession({
				container,
				item: { id: draggedId ?? 'foreign', type: undefined, data: undefined },
				rect,
				originContainerId: 'a',
				isOrigin: sessionOptions.isOrigin ?? dragged !== undefined
			})
		}
	}
}

function rectAt(x: number, y: number, width: number, height: number): Rect {
	return { x, y, width, height }
}

afterEach(() => {
	document.body.innerHTML = ''
})

describe('list session, origin', () => {
	it('starts at the index of the dragged item', () => {
		expect(build().session('i2').origin()).toEqual({ index: 2 })
	})

	it('a foreign item has no origin', () => {
		expect(build().session(null, { isOrigin: false }).origin()).toBeNull()
	})

	it('equals compares the index', () => {
		const s = build().session('i0')
		expect(s.equals({ index: 1 }, { index: 1 })).toBe(true)
		expect(s.equals({ index: 1 }, { index: 2 })).toBe(false)
	})
})

describe('list session, zones', () => {
	it('gives one zone for each insert index, in viewport coordinates', () => {
		const zones = build().session('i1').zones()
		expect(zones.map((z) => z.place.index)).toEqual([0, 1, 2, 3])
		expect(zones.every((z) => z.containerId === 'a')).toBe(true)
	})

	it('without the dragged item the indexes run to the item count', () => {
		const zones = build().session(null).zones()
		expect(zones.map((z) => z.place.index)).toEqual([0, 1, 2, 3, 4])
	})

	it('an empty list gives one zone at index 0', () => {
		const zones = build({ count: 0 }).session(null).zones()
		expect(zones.map((z) => z.place.index)).toEqual([0])
	})

	it('moves the zones with the scroll of the container', () => {
		const still = build().session('i1').zones()
		const scrolled = build({ scrollTop: 30 }).session('i1').zones()
		expect((scrolled[1]?.rect.y ?? 0) - (still[1]?.rect.y ?? 0)).toBe(-30)
	})

	it('leaves out items that are outside the visible part of the container', () => {
		const { session } = build({ count: 12, containerRect: rectAt(0, 0, 100, 150) })
		const zones = session(null).zones()
		expect(zones.length).toBeLessThan(13)
		expect(zones.length).toBeGreaterThan(0)
	})
})

describe('list session, placement', () => {
	it('puts the first index at the top of the first item, with the size of the dragged item', () => {
		const s = build().session('i2')
		expect(s.placement({ index: 0 })?.rect).toEqual(rectAt(0, 0, 100, 50))
	})

	it('puts a middle index below the item before it, after the gap', () => {
		const s = build().session('i3')
		expect(s.placement({ index: 2 })?.rect).toEqual(rectAt(0, 2 * 60 - 10 + 10 - 0, 100, 50))
	})

	it('puts the last index below the last item', () => {
		const s = build().session(null)
		expect(s.placement({ index: 4 })?.rect).toEqual(rectAt(0, 240, 100, 50))
	})

	it('has no placement without a target', () => {
		expect(build().session('i0').placement(null)).toBeNull()
	})

	it('uses x for a horizontal list', () => {
		const s = build({ horizontal: true }).session('i0')
		expect(s.placement({ index: 3 })?.rect).toEqual(rectAt(330, 0, 100, 50))
	})

	it('uses the size of the dragged item and not the size of its neighbours', () => {
		const built = build()
		const strategy = built.container.strategy()
		const big = strategy.createSession({
			container: built.container,
			item: { id: 'foreign', type: undefined, data: undefined },
			rect: rectAt(0, 0, 80, 200),
			originContainerId: 'other',
			isOrigin: false
		})
		const placed = big.placement({ index: 1 })?.rect
		expect(placed?.height).toBe(200)
	})

	it('puts an item in an empty list inside the content box of the container', () => {
		const s = build({ count: 0 }).session(null)
		const rect = s.placement({ index: 0 })?.rect
		expect(rect?.x).toBe(0)
		expect(rect?.y).toBe(0)
		expect(rect?.height).toBe(50)
	})

	it('the box follows the scroll of the container', () => {
		const still = build().session(null).placement({ index: 2 })?.rect.y ?? 0
		const scrolled = build({ scrollTop: 25 }).session(null).placement({ index: 2 })?.rect.y ?? 0
		expect(still - scrolled).toBe(25)
	})
})

describe('list session, displacement and growth', () => {
	it('opens a gap of one item and one gap for an item from another list', () => {
		const out = build().session(null).displacement({ index: 1 })
		expect([...out.keys()]).toEqual(['i1', 'i2', 'i3'])
		expect(out.get('i1')).toEqual({ x: 0, y: 60 })
	})

	it('closes the gap of its own item when it is not over its own list', () => {
		const out = build().session('i1').displacement(null)
		expect([...out.keys()]).toEqual(['i2', 'i3'])
		expect(out.get('i2')).toEqual({ x: 0, y: -60 })
	})

	it('moves nothing when the dragged item is over its own place', () => {
		expect(build().session('i1').displacement({ index: 1 }).size).toBe(0)
	})

	it('moves along x in a horizontal list', () => {
		const out = build({ horizontal: true }).session(null).displacement({ index: 2 })
		expect(out.get('i2')).toEqual({ x: 110, y: 0 })
	})

	it('the list grows by one step for an item from another list', () => {
		expect(build().session(null).growth({ index: 1 })).toEqual({ width: 0, height: 60 })
		expect(build({ horizontal: true }).session(null).growth({ index: 1 })).toEqual({
			width: 110,
			height: 0
		})
	})

	it('a virtualized list does not grow, because the virtualizer owns its size', () => {
		const virtual = build({ list: { count: () => 100 } })
		expect(virtual.session(null).growth({ index: 1 })).toBeNull()
	})

	it('the list of the dragged item does not grow, and there is no growth without a target', () => {
		expect(build().session('i0').growth({ index: 2 })).toBeNull()
		expect(build().session(null).growth(null)).toBeNull()
	})
})

describe('list session, keyboard', () => {
	it('moves one index with the main-axis keys and stops at the ends', () => {
		const s = build().session('i1')
		expect(s.navigate(null, 'down')).toEqual({ index: 2 })
		expect(s.navigate({ index: 2 }, 'down')).toEqual({ index: 3 })
		expect(s.navigate({ index: 3 }, 'down')).toBeNull()
		expect(s.navigate({ index: 0 }, 'up')).toBeNull()
		expect(s.navigate({ index: 2 }, 'up')).toEqual({ index: 1 })
	})

	it('Home and End go to the first and the last index', () => {
		const s = build().session('i1')
		expect(s.navigate({ index: 2 }, 'home')).toEqual({ index: 0 })
		expect(s.navigate({ index: 0 }, 'end')).toEqual({ index: 3 })
	})

	it('End in a foreign list goes after the last item', () => {
		expect(build().session(null).navigate(null, 'end')).toEqual({ index: 4 })
	})

	it('enters a foreign list at the start with down and at the end with up', () => {
		const s = build().session(null)
		expect(s.navigate(null, 'down')).toEqual({ index: 0 })
		expect(s.navigate(null, 'up')).toEqual({ index: 4 })
	})

	it('cross-axis keys do not move inside the list', () => {
		const s = build().session('i1')
		expect(s.navigate({ index: 1 }, 'left')).toBeNull()
		expect(s.navigate({ index: 1 }, 'right')).toBeNull()
	})

	it('a horizontal list uses left and right', () => {
		const s = build({ horizontal: true }).session('i1')
		expect(s.navigate(null, 'right')).toEqual({ index: 2 })
		expect(s.navigate(null, 'left')).toEqual({ index: 0 })
		expect(s.navigate(null, 'down')).toBeNull()
	})

	it('the count option sets the end of a list that is partly in the DOM', () => {
		const s = build({ count: 4, list: { count: () => 100 } }).session('i1')
		expect(s.navigate(null, 'end')).toEqual({ index: 99 })
		expect(s.navigate({ index: 98 }, 'down')).toEqual({ index: 99 })
		expect(s.navigate({ index: 99 }, 'down')).toBeNull()
	})

	it('leavesContainer is true for the cross-axis keys only', () => {
		const v = build().session('i0')
		expect([v.leavesContainer?.('left'), v.leavesContainer?.('right')]).toEqual([true, true])
		expect([v.leavesContainer?.('up'), v.leavesContainer?.('down')]).toEqual([false, false])
		expect([v.leavesContainer?.('home'), v.leavesContainer?.('end')]).toEqual([false, false])
		const h = build({ horizontal: true }).session('i0')
		expect([h.leavesContainer?.('up'), h.leavesContainer?.('down')]).toEqual([true, true])
		expect(h.leavesContainer?.('left')).toBe(false)
	})
})

describe('list session, leave', () => {
	it('is null when the dragged item is not in this list', () => {
		expect(build().session(null, { isOrigin: false }).leave?.()).toBeNull()
	})

	it('follows only the items after the dragged one', () => {
		expect(build().session('i1').leave?.()?.follow).toEqual(['i2', 'i3'])
		expect(build().session('i3').leave?.()?.follow).toEqual([])
	})

	it('uses the width as the size in a horizontal list', () => {
		const leave = build({ horizontal: true }).session('i0').leave?.()
		expect(leave).toMatchObject({ axis: 'x', size: 100, gap: 10, step: 110 })
	})
})

describe('list session, virtualized placement', () => {
	it('places an index that the virtualizer did not render past the rendered items', () => {
		const rect = build({ count: 4, list: { count: () => 1000 } })
			.session(null)
			.placement({ index: 999 })?.rect
		expect(rect).toBeDefined()
		expect(rect?.y ?? 0).toBeGreaterThan(10_000)
	})

	it('has no estimate without a virtualizer', () => {
		expect(build({ count: 4 }).session(null).placement({ index: 40 })).toBeNull()
	})
})
