import { describe, expect, it } from 'bun:test'

import { rect } from '../src/geometry'
import {
	type ModifierContext,
	restrictToBounds,
	restrictToHorizontalAxis,
	restrictToVerticalAxis,
	snapToGrid
} from '../src/modifiers'

const ctx = (partial: Partial<ModifierContext> = {}): ModifierContext => ({
	position: { x: 37, y: 52 },
	initial: { x: 10, y: 20 },
	ghost: { width: 20, height: 20 },
	bounds: rect(0, 0, 50, 50),
	...partial
})

describe('modifiers', () => {
	it('axis modifiers keep one coordinate', () => {
		expect(restrictToHorizontalAxis(ctx())).toEqual({ x: 37, y: 20 })
		expect(restrictToVerticalAxis(ctx())).toEqual({ x: 10, y: 52 })
	})

	it('restrictToBounds clamps inside the bounds', () => {
		expect(restrictToBounds(ctx())).toEqual({ x: 30, y: 30 })
		expect(restrictToBounds(ctx({ bounds: null }))).toEqual({
			x: 37,
			y: 52
		})
	})

	it('snapToGrid rounds to the step', () => {
		expect(snapToGrid(10)(ctx())).toEqual({ x: 40, y: 50 })
		expect(snapToGrid({ x: 5, y: 25 })(ctx())).toEqual({ x: 35, y: 50 })
	})
})

describe('modifiers edges', () => {
	it('restrictToBounds keeps a position that already fits', () => {
		expect(restrictToBounds(ctx({ position: { x: 10, y: 10 } }))).toEqual({
			x: 10,
			y: 10
		})
	})

	it('restrictToBounds puts a ghost that is larger than the bounds at the start', () => {
		expect(restrictToBounds(ctx({ ghost: { width: 80, height: 80 } }))).toEqual({ x: 0, y: 0 })
	})

	it('restrictToBounds clamps the low side too', () => {
		expect(restrictToBounds(ctx({ position: { x: -30, y: -5 } }))).toEqual({
			x: 0,
			y: 0
		})
	})

	it('snapToGrid with a half step rounds up and gives whole multiples', () => {
		expect(snapToGrid(10)(ctx({ position: { x: 5, y: 14.9 } }))).toEqual({
			x: 10,
			y: 10
		})
	})

	it('modifiers can be chained in order', () => {
		const first = restrictToHorizontalAxis(ctx())
		const second = snapToGrid(10)(ctx({ position: first }))
		expect(second).toEqual({ x: 40, y: 20 })
	})
})
