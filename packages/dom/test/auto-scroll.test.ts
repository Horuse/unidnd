/* eslint-disable @typescript-eslint/no-unsafe-type-assertion, no-await-in-loop */
import { afterEach, describe, expect, it } from 'bun:test'

import { AutoScroller } from '../src/auto-scroll'

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

interface Scroller {
	element: HTMLElement
	scrolls: { top: number; left: number }[]
}

/** A scroll container of 300 x 300 at 100,100, with 1000 x 1000 of content. */
function scroller(options: { scrollTop?: number; scrollLeft?: number } = {}): Scroller {
	const element = document.createElement('div')
	element.dataset.unidndContainer = ''
	element.style.overflowX = 'auto'
	element.style.overflowY = 'auto'
	element.getBoundingClientRect = () => new DOMRect(100, 100, 300, 300)
	Object.defineProperty(element, 'clientHeight', { value: 300 })
	Object.defineProperty(element, 'clientWidth', { value: 300 })
	Object.defineProperty(element, 'scrollHeight', { value: 1000 })
	Object.defineProperty(element, 'scrollWidth', { value: 1000 })
	element.scrollTop = options.scrollTop ?? 0
	element.scrollLeft = options.scrollLeft ?? 0
	const scrolls: { top: number; left: number }[] = []
	element.scrollBy = ((init: ScrollToOptions) => {
		const top = init.top ?? 0
		const left = init.left ?? 0
		scrolls.push({ top, left })
		element.scrollTop += top
		element.scrollLeft += left
	}) as typeof element.scrollBy
	document.body.append(element)
	return { element, scrolls }
}

function under(...elements: HTMLElement[]) {
	document.elementsFromPoint = () => elements
}

afterEach(() => {
	document.body.innerHTML = ''
	Reflect.deleteProperty(document, 'elementsFromPoint')
})

describe('AutoScroller', () => {
	it('does not scroll while the pointer is in the middle', async () => {
		const { element, scrolls } = scroller({ scrollTop: 100, scrollLeft: 100 })
		under(element)
		const auto = new AutoScroller({}, () => undefined)
		auto.update({ x: 250, y: 250 })
		await wait(50)
		auto.stop()
		expect(scrolls).toEqual([])
	})

	it('scrolls down near the bottom edge, and not sideways', async () => {
		const { element, scrolls } = scroller({ scrollTop: 100, scrollLeft: 100 })
		under(element)
		const auto = new AutoScroller({}, () => undefined)
		auto.update({ x: 250, y: 395 })
		await wait(50)
		auto.stop()
		expect(scrolls.length).toBeGreaterThan(0)
		expect(scrolls.every((s) => s.top > 0 && s.left === 0)).toBe(true)
	})

	it('scrolls up near the top edge and left near the left edge', async () => {
		const { element, scrolls } = scroller({ scrollTop: 100, scrollLeft: 100 })
		under(element)
		const auto = new AutoScroller({}, () => undefined)
		auto.update({ x: 105, y: 105 })
		await wait(50)
		auto.stop()
		expect(scrolls.some((s) => s.top < 0)).toBe(true)
		expect(scrolls.some((s) => s.left < 0)).toBe(true)
	})

	it('does not scroll up when the container is already at the top', async () => {
		const { element, scrolls } = scroller()
		under(element)
		const auto = new AutoScroller({}, () => undefined)
		auto.update({ x: 250, y: 105 })
		await wait(50)
		auto.stop()
		expect(scrolls).toEqual([])
	})

	it('does not scroll down past the end of the content', async () => {
		const { element, scrolls } = scroller({ scrollTop: 700 })
		under(element)
		const auto = new AutoScroller({}, () => undefined)
		auto.update({ x: 250, y: 395 })
		await wait(50)
		auto.stop()
		expect(scrolls).toEqual([])
	})

	it('scrolls faster the closer the pointer is to the edge', async () => {
		const speeds: number[] = []
		for (const y of [320, 360, 399]) {
			const { element, scrolls } = scroller({ scrollTop: 100 })
			under(element)
			const auto = new AutoScroller({}, () => undefined)
			auto.update({ x: 250, y })
			await wait(30)
			auto.stop()
			speeds.push(scrolls[0]?.top ?? 0)
			document.body.innerHTML = ''
		}
		expect(speeds[0] ?? 0).toBeGreaterThan(0)
		expect(speeds[1] ?? 0).toBeGreaterThan(speeds[0] ?? 0)
		expect(speeds[2] ?? 0).toBeGreaterThan(speeds[1] ?? 0)
	})

	it('a larger maxSpeed scrolls faster', async () => {
		const fast = scroller({ scrollTop: 100 })
		under(fast.element)
		const a = new AutoScroller({ maxSpeed: 60 }, () => undefined)
		a.update({ x: 250, y: 390 })
		await wait(30)
		a.stop()
		document.body.innerHTML = ''
		const slow = scroller({ scrollTop: 100 })
		under(slow.element)
		const b = new AutoScroller({ maxSpeed: 15 }, () => undefined)
		b.update({ x: 250, y: 390 })
		await wait(30)
		b.stop()
		expect(fast.scrolls[0]?.top ?? 0).toBeGreaterThan(slow.scrolls[0]?.top ?? 0)
	})

	it('a smaller zone ratio leaves the near-edge area without scroll', async () => {
		const { element, scrolls } = scroller({ scrollTop: 100 })
		under(element)
		const auto = new AutoScroller({ zoneRatio: 0.1 }, () => undefined)
		auto.update({ x: 250, y: 350 })
		await wait(40)
		auto.stop()
		expect(scrolls).toEqual([])
	})

	it('ignores an element that does not overflow, or is not a drag container', async () => {
		const flat = scroller({ scrollTop: 100 })
		flat.element.style.overflowX = 'visible'
		flat.element.style.overflowY = 'visible'
		const plain = scroller({ scrollTop: 100 })
		delete plain.element.dataset.unidndContainer
		under(flat.element, plain.element)
		const auto = new AutoScroller({}, () => undefined)
		auto.update({ x: 250, y: 395 })
		await wait(40)
		auto.stop()
		expect(flat.scrolls).toEqual([])
		expect(plain.scrolls).toEqual([])
	})

	it('a data-unidnd-scroll element also scrolls', async () => {
		const { element, scrolls } = scroller({ scrollTop: 100 })
		delete element.dataset.unidndContainer
		element.dataset.unidndScroll = ''
		under(element)
		const auto = new AutoScroller({}, () => undefined)
		auto.update({ x: 250, y: 395 })
		await wait(40)
		auto.stop()
		expect(scrolls.length).toBeGreaterThan(0)
	})

	it('stops scrolling when the pointer leaves the edge zone', async () => {
		const { element, scrolls } = scroller({ scrollTop: 100 })
		under(element)
		const auto = new AutoScroller({}, () => undefined)
		auto.update({ x: 250, y: 395 })
		await wait(30)
		auto.update({ x: 250, y: 250 })
		const count = scrolls.length
		await wait(40)
		auto.stop()
		expect(scrolls.length).toBe(count)
	})

	it('stops scrolling when the pointer leaves the container', async () => {
		const { element, scrolls } = scroller({ scrollTop: 100 })
		under(element)
		const auto = new AutoScroller({}, () => undefined)
		auto.update({ x: 250, y: 395 })
		await wait(30)
		under()
		auto.update({ x: 900, y: 900 })
		const count = scrolls.length
		await wait(40)
		auto.stop()
		expect(scrolls.length).toBe(count)
	})

	it('stop ends every scroll and the pending refresh', async () => {
		const { element, scrolls } = scroller({ scrollTop: 100 })
		under(element)
		let refreshes = 0
		const auto = new AutoScroller({}, () => {
			refreshes++
		})
		auto.update({ x: 250, y: 395 })
		await wait(30)
		auto.stop()
		const count = scrolls.length
		const seen = refreshes
		await wait(50)
		expect(scrolls.length).toBe(count)
		expect(refreshes).toBe(seen)
	})

	it('tells the caller after a scroll, and not once per frame', async () => {
		const { element } = scroller({ scrollTop: 100 })
		under(element)
		let refreshes = 0
		const auto = new AutoScroller({}, () => {
			refreshes++
		})
		auto.update({ x: 250, y: 395 })
		await wait(80)
		auto.stop()
		expect(refreshes).toBeGreaterThan(0)
		expect(refreshes).toBeLessThan(10)
	})

	it('keeps stopOnDrop from the options', () => {
		expect(new AutoScroller({ stopOnDrop: true }, () => undefined).stopOnDrop).toBe(true)
		expect(new AutoScroller({}, () => undefined).stopOnDrop).toBe(false)
	})

	it('scrolls two nested containers under the pointer', async () => {
		const outer = scroller({ scrollTop: 100 })
		const inner = scroller({ scrollTop: 100 })
		under(inner.element, outer.element)
		const auto = new AutoScroller({}, () => undefined)
		auto.update({ x: 250, y: 395 })
		await wait(40)
		auto.stop()
		expect(outer.scrolls.length).toBeGreaterThan(0)
		expect(inner.scrolls.length).toBeGreaterThan(0)
	})

	it('keeps scrolling after the pointer leaves the container past its edge', async () => {
		const { element, scrolls } = scroller({ scrollTop: 500 })
		under(element)
		const auto = new AutoScroller({}, () => undefined)
		auto.update({ x: 250, y: 120 })
		await wait(50)
		under()
		const before = scrolls.length
		auto.update({ x: 250, y: 80 })
		await wait(50)
		auto.stop()
		expect(scrolls.length).toBeGreaterThan(before)
		expect(scrolls.at(-1)?.top).toBeLessThan(0)
	})

	it('stops when the pointer goes farther than one zone beyond the edge', async () => {
		const { element, scrolls } = scroller({ scrollTop: 500 })
		under(element)
		const auto = new AutoScroller({}, () => undefined)
		auto.update({ x: 250, y: 120 })
		await wait(50)
		under()
		auto.update({ x: 250, y: -200 })
		await wait(50)
		const count = scrolls.length
		await wait(50)
		auto.stop()
		expect(scrolls.length).toBe(count)
	})

	it('does not scroll down when the pointer is beside the container', async () => {
		const { element, scrolls } = scroller({ scrollTop: 100 })
		under(element)
		const auto = new AutoScroller({}, () => undefined)
		auto.update({ x: 50, y: 380 })
		await wait(50)
		auto.stop()
		expect(scrolls).toEqual([])
	})

	it('stops the vertical scroll when the pointer moves out sideways', async () => {
		const { element, scrolls } = scroller({ scrollTop: 100 })
		under(element)
		const auto = new AutoScroller({}, () => undefined)
		auto.update({ x: 250, y: 390 })
		await wait(50)
		expect(scrolls.length).toBeGreaterThan(0)
		auto.update({ x: 50, y: 390 })
		await wait(30)
		const count = scrolls.length
		await wait(50)
		auto.stop()
		expect(scrolls.length).toBe(count)
	})

	it('stops the horizontal scroll when the pointer moves out above or below', async () => {
		const { element, scrolls } = scroller({ scrollLeft: 100 })
		under(element)
		const auto = new AutoScroller({}, () => undefined)
		auto.update({ x: 390, y: 250 })
		await wait(50)
		expect(scrolls.length).toBeGreaterThan(0)
		auto.update({ x: 390, y: 50 })
		await wait(30)
		const count = scrolls.length
		await wait(50)
		auto.stop()
		expect(scrolls.length).toBe(count)
	})

	it('stops when the pointer is far above the container, even inside one zone', async () => {
		const { element, scrolls } = scroller({ scrollTop: 500 })
		under(element)
		const auto = new AutoScroller({}, () => undefined)
		auto.update({ x: 250, y: 120 })
		await wait(50)
		under()
		auto.update({ x: 250, y: -60 })
		await wait(30)
		const count = scrolls.length
		await wait(50)
		auto.stop()
		expect(scrolls.length).toBe(count)
	})

	it('stops when the pointer moves over another container', async () => {
		const { element, scrolls } = scroller({ scrollTop: 500 })
		const other = document.createElement('div')
		other.dataset.unidndContainer = ''
		under(element)
		const auto = new AutoScroller({}, () => undefined)
		auto.update({ x: 250, y: 120 })
		await wait(50)
		under(other)
		auto.update({ x: 250, y: 90 })
		await wait(30)
		const count = scrolls.length
		await wait(50)
		auto.stop()
		expect(scrolls.length).toBe(count)
	})
})
