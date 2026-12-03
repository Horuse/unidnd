import { describe, expect, it } from 'bun:test'

import {
	center,
	contains,
	distanceBetween,
	intersection,
	isZero,
	rect,
	subtract,
	translate,
	ZERO
} from '../src/geometry'

describe('geometry edges', () => {
	it('contains counts the border as inside on every side', () => {
		const r = rect(10, 10, 20, 20)
		for (const p of [
			{ x: 10, y: 10 },
			{ x: 30, y: 10 },
			{ x: 10, y: 30 },
			{ x: 30, y: 30 }
		]) {
			expect(contains(r, p)).toBe(true)
		}
		expect(contains(r, { x: 9.99, y: 20 })).toBe(false)
		expect(contains(r, { x: 20, y: 30.01 })).toBe(false)
	})

	it('intersection of touching rects has no area', () => {
		expect(intersection(rect(0, 0, 10, 10), rect(10, 0, 10, 10)).width).toBe(0)
	})

	it('intersection ignores which rect is first', () => {
		const a = rect(0, 0, 30, 30)
		const b = rect(20, 10, 30, 5)
		expect(intersection(a, b)).toEqual(intersection(b, a))
		expect(intersection(a, b)).toEqual({ width: 10, height: 5 })
	})

	it('a rect inside another intersects with its own size', () => {
		expect(intersection(rect(0, 0, 100, 100), rect(10, 10, 20, 30))).toEqual({
			width: 20,
			height: 30
		})
	})

	it('center handles negative origins', () => {
		expect(center(rect(-20, -10, 10, 10))).toEqual({ x: -15, y: -5 })
	})

	it('translate keeps the size and does not change the input', () => {
		const r = rect(1, 2, 3, 4)
		expect(translate(r, { x: 10, y: -2 })).toEqual(rect(11, 0, 3, 4))
		expect(r).toEqual(rect(1, 2, 3, 4))
	})

	it('subtract and distanceBetween agree', () => {
		const a = { x: 3, y: 4 }
		expect(subtract(a, { x: 0, y: 0 })).toEqual(a)
		expect(distanceBetween(a, { x: 0, y: 0 })).toBe(5)
	})

	it('ZERO is frozen and isZero detects only a full zero', () => {
		expect(Object.isFrozen(ZERO)).toBe(true)
		expect(isZero(ZERO)).toBe(true)
		expect(isZero({ x: 0, y: 0.001 })).toBe(false)
	})
})
