/* eslint-disable @typescript-eslint/no-unsafe-type-assertion, unicorn/consistent-function-scoping */
import { describe, expect, it } from 'bun:test'

import { animateFrames, tweenPoint } from '../src/animate'
import { DEFAULT_ANIMATION_CONFIG, resolveAnimationConfig } from '../src/animation/config'
import { runPlan } from '../src/animation/scroll-sync'
import { parseEasing } from '../src/easing'
import {
	intersects,
	layoutRect,
	px,
	toContentRect,
	toViewportRect,
	viewportRect,
	visibleBounds
} from '../src/measure'
import { animateElement, NO_MOTION } from '../src/motion'
import { delay, distance } from '../src/sensors/conditions'
import { StyleGuard } from '../src/style-guard'

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

function box(x: number, y: number, width: number, height: number): HTMLElement {
	const el = document.createElement('div')
	el.getBoundingClientRect = () => new DOMRect(x, y, width, height)
	return el
}

describe('parseEasing', () => {
	it('linear returns its input', () => {
		const f = parseEasing('linear')
		expect([0, 0.25, 0.5, 1].map(f)).toEqual([0, 0.25, 0.5, 1])
	})

	it('every curve starts at 0 and ends at 1', () => {
		for (const name of [
			'ease',
			'ease-in',
			'ease-out',
			'ease-in-out',
			'cubic-bezier(0.1, 0.7, 0.3, 1)'
		]) {
			const f = parseEasing(name)
			expect(f(0)).toBe(0)
			expect(f(1)).toBe(1)
		}
	})

	it('matches the CSS values of the keyword curves', () => {
		expect(parseEasing('ease')(0.5)).toBeCloseTo(0.8024, 3)
		expect(parseEasing('ease-in')(0.5)).toBeCloseTo(0.3153, 3)
		expect(parseEasing('ease-out')(0.5)).toBeCloseTo(0.6847, 3)
		expect(parseEasing('ease-in-out')(0.5)).toBeCloseTo(0.5, 6)
	})

	it('the standard curves never go backwards', () => {
		for (const name of [
			'ease',
			'ease-in',
			'ease-out',
			'ease-in-out',
			'cubic-bezier(0.25, 0.46, 0.45, 0.94)'
		]) {
			const f = parseEasing(name)
			let last = 0
			for (let i = 1; i <= 100; i++) {
				const value = f(i / 100)
				expect(value).toBeGreaterThanOrEqual(last - 1e-9)
				last = value
			}
		}
	})

	it('a bezier with y outside 0..1 overshoots, like in CSS', () => {
		const f = parseEasing('cubic-bezier(0.34, 1.56, 0.64, 1)')
		const peak = Math.max(...Array.from({ length: 100 }, (_, i) => f((i + 1) / 100)))
		expect(peak).toBeGreaterThan(1)
	})

	it('clamps the progress outside 0..1', () => {
		const f = parseEasing('ease')
		expect(f(-1)).toBe(0)
		expect(f(2)).toBe(1)
	})

	it('accepts upper case and extra spaces', () => {
		expect(parseEasing('  EASE-OUT ')(0.5)).toBeCloseTo(0.6847, 3)
		expect(parseEasing('cubic-bezier( 0 , 0 , 1 , 1 )')(0.3)).toBeCloseTo(0.3, 5)
	})

	it('reads steps, step-start, step-end and linear()', () => {
		const end = parseEasing('steps(4)')
		expect([0, 0.24, 0.26, 0.99, 1].map(end)).toEqual([0, 0, 0.25, 0.75, 1])
		const start = parseEasing('steps(4, jump-start)')
		expect([0, 0.24, 0.26, 1].map(start)).toEqual([0.25, 0.25, 0.5, 1])
		expect(parseEasing('step-end')(0.5)).toBe(0)
		expect(parseEasing('step-start')(0.5)).toBe(1)
		const both = parseEasing('steps(2, jump-both)')
		expect([0.1, 0.6].map(both)).toEqual([1 / 3, 2 / 3])
		const piecewise = parseEasing('linear(0, 0.25 50%, 1)')
		expect(piecewise(0)).toBe(0)
		expect(piecewise(0.5)).toBeCloseTo(0.25, 6)
		expect(piecewise(0.75)).toBeCloseTo(0.625, 6)
		expect(piecewise(1)).toBe(1)
	})

	it('does not throw on a value it cannot read, and uses linear', () => {
		const fallback = parseEasing('nonsense')
		expect(fallback(0.3)).toBeCloseTo(0.3, 6)
		expect(parseEasing('')(0.7)).toBeCloseTo(0.7, 6)
	})
})

describe('resolveAnimationConfig', () => {
	it('without input gives the defaults', () => {
		expect(resolveAnimationConfig()).toEqual(DEFAULT_ANIMATION_CONFIG)
	})

	it('a number sets the duration and keeps the easing', () => {
		const config = resolveAnimationConfig({ drop: 90 })
		expect(config.drop).toEqual({ duration: 90, easing: DEFAULT_ANIMATION_CONFIG.drop.easing })
	})

	it('a partial transition keeps the other field', () => {
		const config = resolveAnimationConfig({ drop: { easing: 'linear' } })
		expect(config.drop).toEqual({
			duration: DEFAULT_ANIMATION_CONFIG.drop.duration,
			easing: 'linear'
		})
	})

	it('a duration of zero is kept and not replaced by the default', () => {
		expect(resolveAnimationConfig({ drop: 0 }).drop.duration).toBe(0)
		expect(
			resolveAnimationConfig({ siblingShift: { duration: 0 } }).siblingShift.duration
		).toBe(0)
	})

	it('builds on a base, so a later change keeps an earlier one', () => {
		const first = resolveAnimationConfig({ drop: 10 })
		const second = resolveAnimationConfig({ return: 20 }, first)
		expect(second.drop.duration).toBe(10)
		expect(second.return.duration).toBe(20)
	})

	it('does not change the default config', () => {
		const before = structuredClone(DEFAULT_ANIMATION_CONFIG)
		resolveAnimationConfig({ drop: 1 })
		expect(DEFAULT_ANIMATION_CONFIG).toEqual(before)
	})
})

describe('start conditions', () => {
	const state = (dx: number, dy = 0, elapsed = 0) => ({
		start: { x: 0, y: 0 },
		current: { x: dx, y: dy },
		elapsed
	})

	it('distance waits, then is satisfied at the distance', () => {
		const c = distance(10)
		expect(c.evaluate(state(9))).toBe('pending')
		expect(c.evaluate(state(10))).toBe('satisfied')
		expect(c.evaluate(state(6, 8))).toBe('satisfied')
		expect(c.delay).toBeNull()
	})

	it('distance aborts when the move passes the tolerance', () => {
		const c = distance(5, 20)
		expect(c.evaluate(state(21))).toBe('aborted')
		expect(c.evaluate(state(20))).toBe('satisfied')
	})

	it('delay is satisfied after the time, and exposes the delay', () => {
		const c = delay(300)
		expect(c.delay).toBe(300)
		expect(c.evaluate(state(0, 0, 299))).toBe('pending')
		expect(c.evaluate(state(0, 0, 300))).toBe('satisfied')
	})

	it('delay aborts when the pointer moves too far before the time', () => {
		const c = delay(300, 8)
		expect(c.evaluate(state(9, 0, 100))).toBe('aborted')
		expect(c.evaluate(state(3, 0, 100))).toBe('pending')
	})

	it('delay without a tolerance ignores movement', () => {
		expect(delay(300).evaluate(state(500, 500, 100))).toBe('pending')
	})
})

describe('StyleGuard', () => {
	it('puts back the first value after many writes to one property', () => {
		const el = document.createElement('div')
		el.style.opacity = '0.5'
		const guard = new StyleGuard()
		guard.set(el, 'opacity', '0')
		guard.set(el, 'opacity', '0.2')
		expect(el.style.opacity).toBe('0.2')
		guard.restore()
		expect(el.style.opacity).toBe('0.5')
	})

	it('restores an empty property to empty', () => {
		const el = document.createElement('div')
		const guard = new StyleGuard()
		guard.set(el, 'transform', 'translate3d(1px, 2px, 0)')
		guard.restore()
		expect(el.style.transform).toBe('')
	})

	it('original gives the saved value, or an empty string when nothing was saved', () => {
		const el = document.createElement('div')
		el.style.paddingBottom = '4px'
		const guard = new StyleGuard()
		expect(guard.original(el, 'paddingBottom')).toBe('')
		guard.set(el, 'paddingBottom', '40px')
		expect(guard.original(el, 'paddingBottom')).toBe('4px')
	})

	it('keeps elements and properties apart', () => {
		const a = document.createElement('div')
		const b = document.createElement('div')
		b.style.opacity = '0.3'
		const guard = new StyleGuard()
		guard.set(a, 'opacity', '1')
		guard.set(b, 'opacity', '1')
		guard.set(a, 'transform', 'none')
		guard.restore()
		expect([a.style.opacity, b.style.opacity, a.style.transform]).toEqual(['', '0.3', ''])
	})

	it('restores the transition only after a frame, so the restored values do not animate', async () => {
		const el = document.createElement('div')
		el.style.transition = 'opacity 1s'
		const guard = new StyleGuard()
		guard.set(el, 'transition', 'transform 200ms')
		guard.set(el, 'transform', 'translate3d(0, 10px, 0)')
		guard.restore()
		expect(el.style.transition).toBe('none')
		expect(el.style.transform).toBe('')
		await wait(50)
		expect(el.style.transition).toBe('opacity 1s')
	})

	it('a second restore does nothing', () => {
		const el = document.createElement('div')
		const guard = new StyleGuard()
		guard.set(el, 'opacity', '0')
		guard.restore()
		el.style.opacity = '0.9'
		guard.restore()
		expect(el.style.opacity).toBe('0.9')
	})
})

describe('measure', () => {
	it('px reads a number and falls back to zero', () => {
		expect(px('12.5px')).toBe(12.5)
		expect(px('-3px')).toBe(-3)
		expect(px('auto')).toBe(0)
		expect(px('')).toBe(0)
		expect(px('normal')).toBe(0)
	})

	it('intersects treats touching rects as apart', () => {
		const a = { x: 0, y: 0, width: 10, height: 10 }
		expect(intersects(a, { x: 10, y: 0, width: 5, height: 5 })).toBe(false)
		expect(intersects(a, { x: 9, y: 9, width: 5, height: 5 })).toBe(true)
		expect(intersects(a, { x: 2, y: 2, width: 1, height: 1 })).toBe(true)
	})

	it('content and viewport rects are inverse, with scroll', () => {
		const container = box(100, 50, 300, 300)
		container.scrollTop = 40
		container.scrollLeft = 10
		const viewport = { x: 130, y: 90, width: 20, height: 20 }
		const content = toContentRect(container, viewport)
		expect(content).toEqual({ x: 40, y: 80, width: 20, height: 20 })
		expect(toViewportRect(container, content)).toEqual(viewport)
	})

	it('visibleBounds starts at the scroll position and has the box size', () => {
		const container = box(0, 0, 300, 200)
		container.scrollTop = 25
		expect(visibleBounds(container)).toEqual({ x: 0, y: 25, width: 300, height: 200 })
	})

	it('viewportRect uses the position of the element on screen', () => {
		expect(viewportRect(box(5, 6, 7, 8))).toEqual({ x: 5, y: 6, width: 7, height: 8 })
	})

	it('layoutRect removes the translate of the element, in either notation', () => {
		for (const value of [
			'translate3d(0px, -60px, 0)',
			'translate(0px, -60px)',
			'matrix(1, 0, 0, 1, 0, -60)',
			'matrix3d(1,0,0,0,0,1,0,0,0,0,1,0,0,-60,0,1)'
		]) {
			const el = box(0, 40, 100, 50)
			el.style.transform = value
			document.body.append(el)
			expect(layoutRect(el).y).toBe(100)
			el.remove()
		}
	})

	it('layoutRect keeps the rect of an element that is not moved', () => {
		expect(layoutRect(box(3, 4, 5, 6))).toEqual({ x: 3, y: 4, width: 5, height: 6 })
	})
})

describe('tweenPoint', () => {
	it('with a zero duration it jumps to the end at once', async () => {
		const seen: unknown[] = []
		const tween = tweenPoint(
			{ x: 0, y: 0 },
			() => ({ x: 5, y: 7 }),
			0,
			(t) => t,
			(p) => seen.push(p)
		)
		await tween.finished
		expect(seen).toEqual([{ x: 5, y: 7 }])
	})

	it('ends exactly on the target, with frames between', async () => {
		const seen: { x: number; y: number }[] = []
		await tweenPoint(
			{ x: 0, y: 0 },
			() => ({ x: 100, y: -40 }),
			60,
			(t) => t,
			(p) => seen.push(p)
		).finished
		expect(seen.length).toBeGreaterThan(1)
		expect(seen.at(-1)).toEqual({ x: 100, y: -40 })
		for (let i = 1; i < seen.length; i++) {
			expect(seen[i]?.x ?? 0).toBeGreaterThanOrEqual(seen[i - 1]?.x ?? 0)
		}
	})

	it('follows a target that moves while it runs', async () => {
		let target = { x: 100, y: 0 }
		const seen: { x: number; y: number }[] = []
		const tween = tweenPoint(
			{ x: 0, y: 0 },
			() => target,
			80,
			(t) => t,
			(p) => seen.push(p)
		)
		await wait(20)
		target = { x: 500, y: 0 }
		await tween.finished
		expect(seen.at(-1)).toEqual({ x: 500, y: 0 })
	})

	it('cancel stops the frames and resolves', async () => {
		const seen: unknown[] = []
		const tween = tweenPoint(
			{ x: 0, y: 0 },
			() => ({ x: 100, y: 0 }),
			500,
			(t) => t,
			(p) => seen.push(p)
		)
		await wait(20)
		tween.cancel()
		await tween.finished
		const count = seen.length
		await wait(40)
		expect(seen.length).toBe(count)
	})
})

describe('animateElement', () => {
	it('ends at once where the DOM has no animate', async () => {
		const el = document.createElement('div')
		Object.defineProperty(el, 'animate', { value: undefined })
		const motion = animateElement(el, [{ opacity: 0 }, { opacity: 1 }], {
			duration: 10,
			easing: 'linear'
		})
		expect(motion).toBe(NO_MOTION)
		await motion.finished
	})

	it('keeps the end state, and passes the timing to the browser', () => {
		const el = document.createElement('div')
		const calls: unknown[] = []
		el.animate = (keyframes: Keyframe[], options: KeyframeAnimationOptions) => {
			calls.push(options)
			return {
				finished: Promise.resolve(),
				cancel: () => undefined,
				keyframes
			} as unknown as Animation
		}
		animateElement(el, [{ opacity: 0 }], { duration: 120, easing: 'ease' })
		expect(calls).toEqual([{ duration: 120, easing: 'ease', fill: 'forwards' }])
	})

	it('finished resolves even when the animation is cancelled with an error', async () => {
		const el = document.createElement('div')
		let cancelled = false
		el.animate = (() => ({
			finished: Promise.reject(new DOMException('cancelled', 'AbortError')),
			cancel: () => {
				cancelled = true
			}
		})) as unknown as typeof el.animate
		const motion = animateElement(el, [], { duration: 1, easing: 'linear' })
		await motion.finished
		motion.cancel()
		expect(cancelled).toBe(true)
	})
})

describe('animateFrames and runPlan', () => {
	it('animateFrames gives progress up to 1 and calls done once, after the last frame', async () => {
		const order: string[] = []
		let last = -1
		await animateFrames(
			40,
			(t) => t,
			(p) => {
				last = p
				order.push('frame')
			},
			() => order.push('done')
		).finished
		expect(last).toBe(1)
		expect(order.filter((x) => x === 'done')).toHaveLength(1)
		expect(order.at(-1)).toBe('done')
	})

	it('animateFrames passes the progress through the easing', async () => {
		const seen: number[] = []
		await animateFrames(
			30,
			(t) => t * t,
			(p) => seen.push(p)
		).finished
		expect(seen.at(-1)).toBe(1)
		expect(seen.every((p) => p >= 0 && p <= 1)).toBe(true)
	})

	it('a cancel skips done and still resolves finished', async () => {
		let done = false
		const run = animateFrames(
			500,
			(t) => t,
			() => undefined,
			() => {
				done = true
			}
		)
		await wait(15)
		run.cancel()
		await run.finished
		await wait(30)
		expect(done).toBe(false)
	})

	it('a cancel before the first frame also resolves', async () => {
		const run = animateFrames(
			500,
			(t) => t,
			() => undefined
		)
		run.cancel()
		await run.finished
	})

	it('runPlan updates the plan, then finalizes it', async () => {
		const log: string[] = []
		let eased = 0
		await runPlan(
			{
				duration: 30,
				update: (e) => {
					eased = e
					log.push('update')
				},
				finalize: () => log.push('finalize')
			},
			30,
			(t) => t
		).finished
		expect(eased).toBe(1)
		expect(log.at(-1)).toBe('finalize')
	})

	it('runPlan does not finalize a cancelled plan, and resolves', async () => {
		let finalized = false
		const run = runPlan(
			{
				duration: 500,
				update: () => undefined,
				finalize: () => {
					finalized = true
				}
			},
			500,
			(t) => t
		)
		await wait(15)
		run.cancel()
		await run.finished
		expect(finalized).toBe(false)
	})
})
