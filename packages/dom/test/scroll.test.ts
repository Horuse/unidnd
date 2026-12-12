import { afterEach, beforeEach, describe, expect, it } from 'bun:test'

import { type ListGeometry, listHalves } from '@unidnd/core'

import { DomDnd, DomItem, list, slidePlaceholder } from '../src'

const STEP = 60
const HEIGHT = 50
const VIEW = 240
const ROOT_TOP = 100

const original = Element.prototype.getBoundingClientRect.bind(Element.prototype)
const scrollTops = new WeakMap<Element, number>()
const scrollLefts = new WeakMap<Element, number>()
const base = new WeakMap<Element, { x: number; y: number; width: number; height: number }>()

/** Reads the `translate3d` or `translate` offset that the library wrote on `element`. */
function offsetOf(element: HTMLElement): { x: number; y: number } {
	const own = /^(-?[\d.]+)px (-?[\d.]+)px$/.exec(element.style.translate)
	if (own) return { x: Number(own[1]), y: Number(own[2]) }
	const match = /translate(?:3d)?\((-?[\d.]+)px,\s*(-?[\d.]+)px/.exec(element.style.transform)
	return match ? { x: Number(match[1]), y: Number(match[2]) } : { x: 0, y: 0 }
}

/**
 * A small layout model. A slot sits at its base place, minus the scroll of the root, plus the
 * offset that the library wrote on the slot. The ghost and the boxes use fixed viewport places.
 */
function install(): void {
	Element.prototype.getBoundingClientRect = function (this: Element): DOMRect {
		const own = base.get(this)
		if (!own || !(this instanceof HTMLElement)) return new DOMRect(0, 0, 0, 0)
		const root = this.closest<HTMLElement>('[data-unidnd-container]')
		const scroll = root && root !== this ? (scrollTops.get(root) ?? 0) : 0
		const scrollX = root && root !== this ? (scrollLefts.get(root) ?? 0) : 0
		const shift = offsetOf(this)
		const parentShift =
			this.parentElement && this.parentElement !== root && this.parentElement.dataset.slot
				? offsetOf(this.parentElement)
				: { x: 0, y: 0 }
		return new DOMRect(
			own.x - scrollX + shift.x + parentShift.x,
			own.y - scroll + shift.y + parentShift.y,
			own.width,
			own.height
		)
	}
}

function build(dnd: DomDnd, count: number, zones?: ListGeometry) {
	const root = document.createElement('div')
	root.dataset.unidndContainer = 'a'
	base.set(root, { x: 0, y: ROOT_TOP, width: 100, height: VIEW })
	Object.defineProperty(root, 'scrollTop', {
		get: () => scrollTops.get(root) ?? 0,
		set: (value: number) => scrollTops.set(root, value)
	})
	Object.defineProperty(root, 'clientHeight', { value: VIEW })
	Object.defineProperty(root, 'scrollHeight', { value: count * STEP })
	document.body.append(root)
	const container = dnd.addContainer({ id: 'a', element: root, strategy: list({ zones }) })
	const items: DomItem[] = []
	for (let i = 0; i < count; i++) {
		const slot = document.createElement('div')
		slot.dataset.slot = '1'
		base.set(slot, { x: 0, y: ROOT_TOP + i * STEP, width: 100, height: HEIGHT })
		Object.defineProperty(slot, 'offsetHeight', { value: HEIGHT })
		const content = document.createElement('div')
		base.set(content, { x: 0, y: ROOT_TOP + i * STEP, width: 100, height: HEIGHT })
		slot.append(content)
		root.append(slot)
		const item = new DomItem({ id: `i${i}`, element: slot, content, index: i })
		dnd.addItem(container, item)
		items.push(item)
	}
	return { root, items }
}

function scrollTo(root: HTMLElement, top: number): void {
	root.scrollTop = top
	root.dispatchEvent(new Event('scroll', { bubbles: false }))
	window.dispatchEvent(new Event('scroll'))
}

function ghostPlace(): { x: number; y: number } | null {
	const ghost = document.querySelector<HTMLElement>('.unidnd-ghost')
	return ghost ? offsetOf(ghost) : null
}

function boxes(): HTMLElement[] {
	return [...document.querySelectorAll<HTMLElement>('.unidnd-placeholder')]
}

beforeEach(install)
afterEach(() => {
	Element.prototype.getBoundingClientRect = original
	document.body.innerHTML = ''
})

describe('scroll during a drag', () => {
	it('keeps the ghost under the pointer while the container scrolls', () => {
		const dnd = new DomDnd({ plugins: [] })
		const { root, items } = build(dnd, 10)
		const first = items[1]
		if (!first) throw new Error('no item')
		dnd.start({
			item: first,
			pointer: { x: 50, y: 175 },
			rect: { x: 0, y: 160, width: 100, height: HEIGHT },
			mode: 'pointer'
		})
		dnd.move({ x: 50, y: 200 }, { x: 0, y: 185 })

		for (const top of [20, 60, 100, 140, 180]) {
			scrollTo(root, top)
			expect(ghostPlace()).toEqual({ x: 0, y: 185 })
		}
	})

	it('keeps a hidden box where it was when a scroll changes the target', () => {
		const dnd = new DomDnd({ plugins: [], animation: {} })
		const { root, items } = build(dnd, 10, listHalves)
		const first = items[0]
		if (!first) throw new Error('no item')
		dnd.start({
			item: first,
			pointer: { x: 50, y: 125 },
			rect: { x: 0, y: 100, width: 100, height: HEIGHT },
			mode: 'pointer'
		})
		dnd.move({ x: 50, y: 230 }, { x: 0, y: 205 })
		const firstBox = boxes().at(-1)
		const startY = offsetOf(firstBox ?? document.body).y

		scrollTo(root, 30)
		expect(dnd.manager.operation.value?.over.value?.place).toEqual({ index: 2 })
		expect(boxes()).toHaveLength(3)
		expect(firstBox?.style.opacity).toBe('0')
		expect(offsetOf(firstBox ?? document.body).y).toBe(startY)
	})

	it('puts the visible box in the container after each scroll', () => {
		const dnd = new DomDnd({ plugins: [] })
		const { root, items } = build(dnd, 10)
		const first = items[0]
		if (!first) throw new Error('no item')
		dnd.start({
			item: first,
			pointer: { x: 50, y: 125 },
			rect: { x: 0, y: 100, width: 100, height: HEIGHT },
			mode: 'pointer'
		})
		dnd.move({ x: 50, y: 230 }, { x: 0, y: 205 })

		for (const top of [0, 30, 90, 150, 210, 300]) {
			scrollTo(root, top)
			const visible = boxes().filter((b) => b.style.opacity === '1')
			expect(visible).toHaveLength(1)
			const y = offsetOf(visible[0] ?? document.body).y
			expect(y).toBeGreaterThanOrEqual(ROOT_TOP - HEIGHT)
			expect(y).toBeLessThanOrEqual(ROOT_TOP + VIEW)
		}
	})

	it('does not move or add a box while the item drops', async () => {
		const dnd = new DomDnd({
			plugins: [],
			animation: { drop: { duration: 40 } },
			visuals: { placeholder: slidePlaceholder() }
		})
		const { items } = build(dnd, 10)
		const first = items[0]
		if (!first) throw new Error('no item')
		dnd.start({
			item: first,
			pointer: { x: 50, y: 125 },
			rect: { x: 0, y: 100, width: 100, height: HEIGHT },
			mode: 'pointer'
		})
		dnd.move({ x: 50, y: 230 }, { x: 0, y: 205 })
		const before = boxes().map((b) => `${offsetOf(b).y}:${b.style.opacity}`)

		const done = dnd.manager.drop()
		const seen = new Set<string>()
		const timer = setInterval(() => {
			for (const b of boxes()) seen.add(`${offsetOf(b).y}`)
		}, 5)
		await done
		clearInterval(timer)

		const expected = before[0]?.split(':')[0] ?? ''
		expect(Array.from(seen)).toEqual([expected])
	})
})

describe('horizontal list with different widths', () => {
	it('keeps the ghost at the pointer for every pointer move and scroll', () => {
		const dnd = new DomDnd({ plugins: [] })
		const root = document.createElement('div')
		root.dataset.unidndContainer = 'h'
		base.set(root, { x: 0, y: 100, width: 400, height: 80 })
		Object.defineProperty(root, 'scrollLeft', {
			get: () => scrollLefts.get(root) ?? 0,
			set: (value: number) => scrollLefts.set(root, value)
		})
		Object.defineProperty(root, 'clientWidth', { value: 400 })
		document.body.append(root)
		const container = dnd.addContainer({
			id: 'h',
			element: root,
			strategy: list({ direction: 'horizontal' })
		})
		const items: DomItem[] = []
		let x = 0
		for (let i = 0; i < 50; i++) {
			const width = 60 + ((i * 29) % 80)
			const slot = document.createElement('div')
			base.set(slot, { x, y: 100, width, height: 50 })
			Object.defineProperty(slot, 'offsetWidth', { value: width })
			const content = document.createElement('div')
			base.set(content, { x, y: 100, width, height: 50 })
			slot.append(content)
			root.append(slot)
			const item = new DomItem({ id: `h${i}`, element: slot, content, index: i })
			dnd.addItem(container, item)
			items.push(item)
			x += width + 8
		}
		Object.defineProperty(root, 'scrollWidth', { value: x })

		const grabbed = items[11]
		if (!grabbed) throw new Error('no item')
		scrollTo(root, 900)
		const rect = grabbed.content.getBoundingClientRect()
		const press = { x: rect.left + 10, y: rect.top + 10 }
		dnd.start({
			item: grabbed,
			pointer: press,
			rect: { x: rect.left, y: rect.top, width: rect.width, height: rect.height },
			mode: 'pointer'
		})

		for (let step = 0; step < 40; step++) {
			const pointer = { x: 380 - step * 9, y: 130 }
			dnd.move(pointer, { x: pointer.x - 10, y: pointer.y - 10 })
			if (step % 5 === 0) scrollTo(root, 900 - step * 20)
			expect(ghostPlace()).toEqual({ x: pointer.x - 10, y: pointer.y - 10 })
		}
	})
})

describe('position and scale', () => {
	it('moves the ghost and the boxes with translate, so scale does not change the position', async () => {
		const dnd = new DomDnd({ plugins: [] })
		const { items } = build(dnd, 5)
		const first = items[0]
		if (!first) throw new Error('no item')
		dnd.start({
			item: first,
			pointer: { x: 50, y: 125 },
			rect: { x: 0, y: 100, width: 100, height: HEIGHT },
			mode: 'pointer'
		})
		dnd.move({ x: 50, y: 230 }, { x: 0, y: 205 })

		const ghost = document.querySelector<HTMLElement>('.unidnd-ghost')
		expect(ghost?.style.translate).toBe('0px 205px')
		expect(ghost?.style.transform).toBe('')
		for (const box of boxes()) {
			expect(box.style.translate).toMatch(/px .*px/)
			expect(box.style.transform).toBe('')
		}
		await Promise.resolve()
	})
})

describe('displacement while the item flies', () => {
	it('keeps the transition of the neighbours when the drag drops or cancels', async () => {
		const dnd = new DomDnd({ plugins: [], animation: { drop: { duration: 60 } } })
		const { items } = build(dnd, 5)
		const first = items[0]
		const neighbour = items[2]
		if (!first || !neighbour) throw new Error('no item')
		dnd.start({
			item: first,
			pointer: { x: 50, y: 125 },
			rect: { x: 0, y: 100, width: 100, height: HEIGHT },
			mode: 'pointer'
		})
		dnd.move({ x: 50, y: 300 }, { x: 0, y: 280 })
		expect(neighbour.content.style.transition).toContain('transform')

		const done = dnd.manager.cancel()
		await Promise.resolve()
		expect(neighbour.content.style.transition).toContain('transform')
		expect(neighbour.content.style.transition).not.toBe('none')
		await done
	})
})

describe('sliding preview during a scroll', () => {
	it('moves without a transition while the container scrolls', () => {
		const dnd = new DomDnd({
			plugins: [],
			animation: { drop: 0 },
			visuals: { placeholder: slidePlaceholder() }
		})
		const { root, items } = build(dnd, 10)
		const first = items[0]
		if (!first) throw new Error('no item')
		dnd.start({
			item: first,
			pointer: { x: 50, y: 125 },
			rect: { x: 0, y: 100, width: 100, height: HEIGHT },
			mode: 'pointer'
		})
		dnd.move({ x: 50, y: 230 }, { x: 0, y: 205 })
		const [box] = boxes()
		expect(box?.style.transition).not.toBe('none')
		scrollTo(root, 30)
		expect(box?.style.transition).toBe('none')
	})
})

describe('plugins', () => {
	it('stay active for every drag and stop only when the dnd is destroyed', async () => {
		const moves: number[] = []
		let removed = 0
		const dnd = new DomDnd({
			animation: { drop: 0 },
			plugins: [
				(host) => {
					const off = host.onMove(() => moves.push(1))
					return () => {
						removed++
						off()
					}
				}
			]
		})
		const { items } = build(dnd, 4)
		const first = items[0]
		if (!first) throw new Error('no item')
		const drag = async () => {
			dnd.start({
				item: first,
				pointer: { x: 50, y: 125 },
				rect: { x: 0, y: 100, width: 100, height: HEIGHT },
				mode: 'pointer'
			})
			dnd.move({ x: 50, y: 180 }, { x: 0, y: 155 })
			await dnd.manager.drop()
		}
		await drag()
		await drag()
		expect(moves).toHaveLength(2)
		expect(removed).toBe(0)
		dnd.destroy()
		expect(removed).toBe(1)
	})
})
