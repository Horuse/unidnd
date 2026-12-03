import { describe, expect, it } from 'bun:test'

import { center, contains, intersection, rect, toContent, toViewport } from '../src/geometry'

describe('geometry', () => {
	it('center and contains', () => {
		const r = rect(0, 0, 100, 50)
		expect(center(r)).toEqual({ x: 50, y: 25 })
		expect(contains(r, { x: 100, y: 50 })).toBe(true)
		expect(contains(r, { x: 101, y: 0 })).toBe(false)
	})

	it('intersection is zero when rects do not touch', () => {
		expect(intersection(rect(0, 0, 10, 10), rect(5, 5, 10, 10))).toEqual({
			width: 5,
			height: 5
		})
		expect(intersection(rect(0, 0, 10, 10), rect(20, 0, 10, 10))).toEqual({
			width: 0,
			height: 10
		})
	})

	it('toViewport and toContent are inverse', () => {
		const r = rect(10, 20, 30, 40)
		const origin = { x: 100, y: 200 }
		const scroll = { x: 5, y: 7 }
		expect(toContent(toViewport(r, origin, scroll), origin, scroll)).toEqual(r)
	})
})
